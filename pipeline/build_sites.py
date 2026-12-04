"""Build candidate restoration sites for one state as a small GeoJSON.

Steps: H3 hex grid -> NLCD land cover shares (cogsieve) -> PAD-US protection
-> neighbor context -> site filter -> 0-100 opportunity score -> GeoJSON.

Usage:
    python build_sites.py --sample 100   # quick timing run, writes to cache/
    python build_sites.py                # full run, writes public/data/sites.geojson
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import time
import urllib.request
import zipfile
from pathlib import Path

# Remote COG read tuning; set before rasterio / exactextract load GDAL.
os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("GDAL_HTTP_MULTIPLEX", "YES")
os.environ.setdefault("GDAL_HTTP_MERGE_CONSECUTIVE_RANGES", "YES")
os.environ.setdefault("VSI_CACHE", "TRUE")
os.environ.setdefault("GDAL_CACHEMAX", "512")

import geopandas as gpd  # noqa: E402
import h3  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import rasterio  # noqa: E402
from rasterio.windows import from_bounds  # noqa: E402
from cogsieve import CoverageScreen, class_coverage  # noqa: E402
from shapely.geometry import Polygon  # noqa: E402

import config as C  # noqa: E402

log = logging.getLogger("build_sites")


# ---- Region and grid -----------------------------------------------------------
def load_region() -> gpd.GeoDataFrame:
    """State boundary from the Census cartographic boundary file (cached)."""
    path = C.CACHE_DIR / f"region_{C.STATE_ABBR}.parquet"
    if not path.exists():
        states = gpd.read_file(C.CENSUS_STATES_URL)
        states[states["STUSPS"] == C.STATE_ABBR][["STUSPS", "geometry"]].to_parquet(path)
    region = gpd.read_parquet(path)
    log.info("Region %s: %d feature, CRS %s", C.STATE_ABBR, len(region), region.crs.to_string())
    return region


def load_counties() -> gpd.GeoDataFrame:
    path = C.CACHE_DIR / f"counties_{C.STATE_ABBR}.parquet"
    if not path.exists():
        counties = gpd.read_file(C.CENSUS_COUNTIES_URL)
        counties = counties[counties["STATEFP"] == C.STATE_FIPS][["NAME", "geometry"]]
        counties.to_parquet(path)
    return gpd.read_parquet(path)


def build_hex_grid(region: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """H3 cells whose centers fall inside the region."""
    geom = region.to_crs("EPSG:4326").geometry.union_all()
    cells = sorted(h3.geo_to_cells(geom, C.H3_RESOLUTION))
    polys = [Polygon([(lng, lat) for lat, lng in h3.cell_to_boundary(c)]) for c in cells]
    hexes = gpd.GeoDataFrame({"id": cells}, geometry=polys, crs="EPSG:4326")
    hexes["area_ha"] = hexes.to_crs(C.AREA_CRS).area / 10_000
    log.info(
        "H3 res %d grid: %d hexes, mean %.1f ha",
        C.H3_RESOLUTION,
        len(hexes),
        hexes["area_ha"].mean(),
    )
    return hexes


# ---- Land cover ----------------------------------------------------------------
def local_nlcd_subset(region: gpd.GeoDataFrame) -> Path:
    """Copy the region's window of the remote NLCD COG to a local GeoTIFF (one ranged read).

    Running exactextract per hex against the remote file costs ~0.2 s/hex in HTTP
    round trips; one windowed read of the whole region takes seconds.
    """
    path = C.CACHE_DIR / f"nlcd_{C.NLCD_YEAR}_{C.STATE_ABBR}.tif"
    if path.exists():
        return path
    start = time.perf_counter()
    with rasterio.open(f"/vsicurl/{C.NLCD_URL}") as src:
        bounds = region.to_crs(src.crs).buffer(2_000).total_bounds
        window = from_bounds(*bounds, transform=src.transform).round_offsets().round_lengths()
        data = src.read(1, window=window)
        profile = src.profile | {
            "driver": "GTiff",
            "height": data.shape[0],
            "width": data.shape[1],
            "transform": src.window_transform(window),
            "compress": "deflate",
            "tiled": True,
            "blockxsize": 512,
            "blockysize": 512,
        }
    with rasterio.open(path, "w", **profile) as dst:
        dst.write(data, 1)
    log.info(
        "NLCD subset: %d x %d px in %.1f s -> %s (%.1f MB)",
        data.shape[1],
        data.shape[0],
        time.perf_counter() - start,
        path.name,
        path.stat().st_size / 1e6,
    )
    return path


def land_cover_shares(hexes: gpd.GeoDataFrame, raster: Path, cache_name: str) -> pd.DataFrame:
    """Per-hex share of every NLCD class, read with cogsieve from the remote COG."""
    path = C.CACHE_DIR / f"{cache_name}.parquet"
    if path.exists():
        log.info("Land cover: using cached %s", path.name)
        return pd.read_parquet(path)

    degraded = {v: k for k, vals in C.DEGRADED.items() for v in vals}
    screen = CoverageScreen(
        name="lc",
        raster=raster,
        pass_classes={v: degraded[v] for v in degraded},
        track_classes={k: v for k, v in C.NLCD_CLASSES.items() if k not in degraded},
        min_coverage=C.MIN_DEGRADED_SHARE,
    )
    start = time.perf_counter()
    covered = class_coverage(hexes[["id", "geometry"]], screen)
    elapsed = time.perf_counter() - start
    log.info("Land cover: %d hexes in %.1f s (%.2f s/hex)", len(hexes), elapsed, elapsed / len(hexes))

    shares = pd.DataFrame({"id": covered["id"]})
    for value in screen.all_classes:
        shares[f"c{value}"] = covered[screen.column_for(value)].to_numpy()
    shares.to_parquet(path)
    return shares


def summarize_land_cover(shares: pd.DataFrame) -> pd.DataFrame:
    """Collapse class shares into the groups the app uses."""
    def total(values: list[int]) -> pd.Series:
        return shares[[f"c{v}" for v in values]].sum(axis=1)

    out = pd.DataFrame({"id": shares["id"]})
    for group, values in C.DEGRADED.items():
        out[group] = total(values)
    out["degraded"] = out[list(C.DEGRADED)].sum(axis=1)
    out["forest"] = total(C.FOREST)
    out["wetland"] = total(C.WETLAND)
    out["natural"] = out["forest"] + out["wetland"]
    out["other_natural"] = total(C.OTHER_NATURAL)
    out["developed"] = total(C.DEVELOPED)
    out["water"] = total([11])
    out["dominant_degraded"] = out[list(C.DEGRADED)].idxmax(axis=1)
    return out


# ---- Protection ----------------------------------------------------------------
def ensure_padus() -> None:
    if C.PADUS_GDB.exists():
        return
    zip_path = C.CACHE_DIR / "padus_state.zip"
    log.info("Downloading PAD-US state file (~213 MB)")
    urllib.request.urlretrieve(C.PADUS_ZIP_URL, zip_path)
    with zipfile.ZipFile(zip_path) as zf:
        members = [m for m in zf.namelist() if m.startswith(f"{C.PADUS_GDB.name}/")]
        zf.extractall(C.CACHE_DIR, members=members)
    zip_path.unlink()


def protection_shares(hexes: gpd.GeoDataFrame) -> pd.DataFrame:
    """Share of each hex in GAP 1-2, GAP 3 and GAP 4, without double counting overlaps.

    Overlapping PAD-US records are resolved so each square meter counts once,
    under its most protective GAP status.
    """
    ensure_padus()
    pad = gpd.read_file(C.PADUS_GDB, layer=C.PADUS_LAYER, columns=["GAP_Sts", "Category"])
    n_raw = len(pad)
    pad = pad[pad["Category"] != "Proclamation"].to_crs(C.AREA_CRS)
    invalid = ~pad.is_valid
    pad.loc[invalid, "geometry"] = pad.loc[invalid, "geometry"].make_valid()
    log.info(
        "PAD-US: %d records, %d after dropping proclamation boundaries, %d geometries fixed",
        n_raw,
        len(pad),
        int(invalid.sum()),
    )

    group_of = {"1": "gap12", "2": "gap12", "3": "gap3", "4": "gap4"}
    pad["group"] = pad["GAP_Sts"].astype(str).map(group_of)
    merged = {g: pad.loc[pad["group"] == g, "geometry"].union_all() for g in ("gap12", "gap3", "gap4")}
    merged["gap3"] = merged["gap3"].difference(merged["gap12"])
    merged["gap4"] = merged["gap4"].difference(merged["gap12"].union(merged["gap3"]))

    grid = hexes[["id", "geometry"]].to_crs(C.AREA_CRS)
    out = pd.DataFrame({"id": hexes["id"]})
    for group, geom in merged.items():
        parts = gpd.GeoDataFrame(geometry=[geom], crs=C.AREA_CRS).explode(index_parts=False)
        parts = parts[parts.geom_type == "Polygon"]
        pieces = gpd.overlay(grid, parts, how="intersection", keep_geom_type=True)
        area = pieces.assign(a=pieces.area).groupby("id")["a"].sum()
        out[group] = out["id"].map(area).fillna(0.0).to_numpy() / grid.area.to_numpy()
    out[["gap12", "gap3", "gap4"]] = out[["gap12", "gap3", "gap4"]].clip(0, 1)
    out["protected"] = out[["gap12", "gap3", "gap4"]].sum(axis=1).clip(0, 1)
    out["protection"] = np.select(
        [
            out["gap12"] >= C.MIN_PROTECTED_SHARE,
            out["gap3"] >= C.MIN_PROTECTED_SHARE,
            out["gap4"] >= C.MIN_PROTECTED_SHARE,
        ],
        ["gap12", "gap3", "gap4"],
        default="unprotected",
    )
    log.info("Protection labels: %s", out["protection"].value_counts().to_dict())
    return out


# ---- Context, filter and score -------------------------------------------------
def neighbor_mean(ids: pd.Series, values: pd.Series) -> np.ndarray:
    """Mean of `values` over each cell's six H3 neighbors that are in the grid."""
    lookup = dict(zip(ids, values, strict=True))
    means = []
    for cell in ids:
        vals = [lookup[n] for n in h3.grid_ring(cell, 1) if n in lookup]
        means.append(float(np.mean(vals)) if vals else 0.0)
    return np.asarray(means)


def score_sites(df: pd.DataFrame) -> pd.DataFrame:
    """Filter to candidate sites and add a 0-100 opportunity score."""
    df = df.copy()
    df["neighbor_natural"] = neighbor_mean(df["id"], df["natural"])
    neighbor_wetland = neighbor_mean(df["id"], df["wetland"])
    df["wetland_context"] = (df["wetland"] + 6 * neighbor_wetland) / 7

    keep = (
        (df["degraded"] >= C.MIN_DEGRADED_SHARE)
        & (df["developed"] <= C.MAX_DEVELOPED_SHARE)
        & ((df["natural"] >= C.MIN_NATURAL_IN_HEX) | (df["neighbor_natural"] >= C.MIN_NATURAL_NEIGHBORS))
    )
    log.info("Site filter: %d of %d hexes kept", int(keep.sum()), len(df))
    sites = df[keep].copy()

    w = C.SCORE_WEIGHTS
    raw = (
        w["degraded"] * sites["degraded"]
        + w["neighbor_natural"] * sites["neighbor_natural"]
        + w["wetland"] * sites["wetland_context"]
    )
    span = raw.max() - raw.min()
    sites["score"] = ((raw - raw.min()) / span * 100).round().astype(int) if span > 0 else 50
    log.info("Raw score range %.3f-%.3f, scaled to 0-100", raw.min(), raw.max())
    return sites


# ---- Output --------------------------------------------------------------------
PCT_COLUMNS = {
    "degraded": "pct_degraded",
    "cultivated": "pct_cultivated",
    "pasture": "pct_pasture",
    "barren": "pct_barren",
    "developed_open": "pct_developed_open",
    "forest": "pct_forest",
    "wetland": "pct_wetland",
    "other_natural": "pct_other_natural",
    "developed": "pct_developed",
    "water": "pct_water",
    "neighbor_natural": "pct_neighbor_natural",
    "protected": "pct_protected",
}


def to_output(sites: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    out = gpd.GeoDataFrame(
        {
            "id": sites["id"],
            "score": sites["score"],
            "county": sites["county"],
            "area_ha": sites["area_ha"].round(1),
            "degraded_ha": (sites["area_ha"] * sites["degraded"]).round(1),
            "dominant_degraded": sites["dominant_degraded"],
            "protection": sites["protection"],
        },
        geometry=sites.geometry,
        crs="EPSG:4326",
    )
    for src, dst in PCT_COLUMNS.items():
        out[dst] = (sites[src] * 100).round().astype(int)  # whole percents keep the file small
    return out.sort_values("score", ascending=False)


def write_compact_geojson(sites: gpd.GeoDataFrame, path: Path) -> None:
    """GDAL writes RFC 7946 GeoJSON with rounded coordinates; re-serialize it without whitespace."""
    tmp = path.with_suffix(".tmp.geojson")
    sites.to_file(tmp, driver="GeoJSON", COORDINATE_PRECISION=5, RFC7946="YES", WRITE_NAME="NO")
    data = json.loads(tmp.read_text())
    path.write_text(json.dumps(data, separators=(",", ":")))
    tmp.unlink()


def run(sample: int | None) -> None:
    C.CACHE_DIR.mkdir(exist_ok=True)
    region = load_region()
    hexes = build_hex_grid(region)
    if sample:
        hexes = hexes.sample(n=sample, random_state=42).sort_values("id").reset_index(drop=True)
        log.info("Sample mode: %d hexes", len(hexes))

    cache_name = f"landcover_{C.NLCD_YEAR}_r{C.H3_RESOLUTION}" + (f"_sample{sample}" if sample else "")
    raster = local_nlcd_subset(region)
    cover = summarize_land_cover(land_cover_shares(hexes, raster, cache_name))
    protect = protection_shares(hexes)

    df = hexes.merge(cover, on="id").merge(protect, on="id")
    counties = load_counties().to_crs(C.AREA_CRS)
    centroids = gpd.GeoDataFrame(df[["id"]], geometry=df.to_crs(C.AREA_CRS).centroid)
    county = gpd.sjoin(centroids, counties, how="left", predicate="within").drop_duplicates("id")
    df["county"] = df["id"].map(county.set_index("id")["NAME"]).fillna("Unknown")

    sites = to_output(gpd.GeoDataFrame(score_sites(df), crs="EPSG:4326"))
    path = C.CACHE_DIR / f"sample{sample}_sites.geojson" if sample else C.OUTPUT_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        path.unlink()
    write_compact_geojson(sites, path)
    log.info("Wrote %d sites to %s (%.2f MB)", len(sites), path, path.stat().st_size / 1e6)
    log.info("Dominant degraded: %s", sites["dominant_degraded"].value_counts().to_dict())
    log.info("Sites without a county match: %d", int((sites["county"] == "Unknown").sum()))
    log.info("Score quartiles: %s", sites["score"].quantile([0.25, 0.5, 0.75]).tolist())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--sample", type=int, default=None, help="run on N random hexes")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    run(args.sample)


if __name__ == "__main__":
    main()
