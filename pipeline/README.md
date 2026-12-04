# Data pipeline

Builds `public/data/sites.geojson`: candidate restoration sites in New Jersey as
H3 hexagons, each with land cover shares, protection status and a 0-100
restoration opportunity score.

```bash
cd pipeline
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python build_sites.py --sample 100   # quick check, writes to cache/
.venv/bin/python build_sites.py                # full run, ~3 min once downloads are cached
```

All settings (sources, region, class groups, thresholds, weights) live in
[`config.py`](config.py). Downloads and intermediate files go to `cache/`
(gitignored), so reruns skip finished steps. Delete a cached file to redo
that step.

## Sources

| Data                        | Version                                                                                    | Access                                                                                                                                                                                                             | License              |
| --------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| State and county boundaries | Census cartographic boundary files 2024, 1:500k                                            | [`cb_2024_us_state_500k.zip`](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip), [`cb_2024_us_county_500k.zip`](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_500k.zip) | Public domain        |
| Land cover                  | Annual NLCD Collection 1 v1, 2024 land cover (`Annual_NLCD_LndCov_2024_CU_C1V1.tif`), 30 m | Cloud-Optimized GeoTIFF on the [Source Cooperative mirror](https://source.coop/kylebarron) of the USGS bucket `s3://usgs-landcover/annual-nlcd/c1/v1/cu/mosaic/`, which is requester-pays                          | Public domain (USGS) |
| Protected areas             | PAD-US 4.1 (March 2025), New Jersey state file                                             | [ScienceBase item 6759abcfd34edfeb8710a004](https://www.sciencebase.gov/catalog/item/6759abcfd34edfeb8710a004), file `PADUS4_1_State_NJ_GDB_KMZ.zip` (213 MB)                                                      | Public domain (USGS) |
| Hex grid                    | [H3](https://h3geo.org/) resolution 8 (~74 ha cells)                                       | `h3` Python package                                                                                                                                                                                                | Apache 2.0           |

Annual NLCD Collection 1.2 (adding 2025) has since been released; when a public
COG copy is available, change `NLCD_YEAR` and `NLCD_URL` in `config.py`.

## Steps

1. **Region.** Read the New Jersey polygon from the Census state file.
2. **Hex grid.** Every H3 resolution 8 cell whose center falls inside the state
   (27,389 cells, mean 73.4 ha). Areas are computed in EPSG:5070 (CONUS Albers,
   equal area).
3. **Land cover subset.** One windowed read of the state's bounding box (plus
   2 km) from the remote NLCD COG, saved as a local 6 MB GeoTIFF. Reading per
   hex over HTTP took ~0.2 s per hex; one bulk read takes ~15 s.
4. **Land cover shares.** [cogsieve](https://github.com/ahotimski00/cogsieve)
   `class_coverage()` (exactextract under the hood) gives each hex's exact
   fractional coverage of every NLCD class, counting partial pixels by area.
   Classes are grouped as:
   - **Degraded / converted:** cultivated crops (82), pasture/hay (81), barren
     (31), developed open space (21)
   - **Natural forest:** deciduous, evergreen, mixed (41, 42, 43)
   - **Wetland:** woody and emergent herbaceous (90, 95)
   - Also reported: developed low to high intensity (22-24), shrub and
     grassland (52, 71), open water (11)

   The dominant degraded type is whichever of the four degraded classes covers
   the most of the hex.

5. **Protection.** PAD-US 4.1 combined layer (fee, easement, designation and
   other records). Proclamation boundaries are dropped because they mark
   administrative outlines, not protected land. Invalid geometries are repaired
   with `make_valid`. Records are merged by GAP status, and overlaps are resolved so
   each area counts once under its most protective status. Each hex gets the
   share in GAP 1-2, GAP 3 and GAP 4, and a label: the most protective status
   covering at least 10% of the hex, otherwise "unprotected".
   - GAP 1-2: managed for biodiversity
   - GAP 3: multiple use, some protection
   - GAP 4: no known conservation mandate (includes many farmland easements)
6. **Neighbor context.** For each hex, the mean natural (forest + wetland)
   share and mean wetland share of its six H3 neighbors inside the state.
7. **Site filter.** Keep hexes that are
   - at least 25% degraded,
   - at most 40% developed (low to high intensity), and
   - at least 15% natural inside the hex, **or** at least 25% natural across
     the neighbors.
8. **Score.** See below.
9. **County.** Each site is tagged with the county containing its center.
10. **Output.** GeoJSON (RFC 7946, WGS 84, 5-decimal coordinates, about 1 m),
    written without whitespace and with whole-number percents to stay under
    5 MB. The 2026-12-04 run kept 7,247 of 27,389 hexes (4.3 MB).

## Restoration opportunity score

```
raw   = 0.45 * degraded share
      + 0.40 * neighbor natural share
      + 0.15 * wetland context
score = round(100 * (raw - min(raw)) / (max(raw) - min(raw)))
```

- **Degraded share** (0-1): how much of the hex could be restored.
- **Neighbor natural share** (0-1): how well restored land would connect to
  existing forest and wetland.
- **Wetland context** (0-1): `(hex wetland + 6 * neighbor wetland mean) / 7`,
  a proxy for hydrology that favors wetland restoration.
- The min-max rescale makes the score **relative to the sites in this run**:
  0 is the weakest kept site, 100 the strongest. It is not comparable across
  regions or runs with different settings.

### Limitations

- **Land cover is not land condition.** "Degraded" here means converted land
  cover. It says nothing about soils, hydrology, invasive species or whether
  the land is in productive farm use that the owner wants to keep.
- **No ownership, cost or feasibility.** Parcels, willing sellers, prices and
  restoration cost are not considered.
- **Hexes are not sites.** A hex is a fixed ~74 ha cell; real projects follow
  parcel and field boundaries and can span several hexes.
- **The weights are a judgment call,** chosen to be simple and explainable,
  not fit to outcomes.
- **Protection status is a summary.** GAP 4 includes farmland preservation
  easements, which protect against development but not for habitat.
- **Single year.** The 2024 snapshot shows no trend; Annual NLCD has 1985 to
  2024 if change over time matters.
- **Edge effects.** Hexes on the state line have fewer neighbors counted.

## Output fields

| Field               | Meaning                                                                                                                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | H3 cell index                                                                                                                                                                                                                 |
| `score`             | 0-100 restoration opportunity score                                                                                                                                                                                           |
| `county`            | County containing the hex center                                                                                                                                                                                              |
| `area_ha`           | Hex area (ha)                                                                                                                                                                                                                 |
| `degraded_ha`       | Degraded land in the hex (ha)                                                                                                                                                                                                 |
| `dominant_degraded` | `cultivated`, `pasture`, `barren` or `developed_open`                                                                                                                                                                         |
| `protection`        | `gap12`, `gap3`, `gap4` or `unprotected`                                                                                                                                                                                      |
| `pct_*`             | Whole percent of the hex in each group: `degraded`, `cultivated`, `pasture`, `barren`, `developed_open`, `forest`, `wetland`, `other_natural`, `developed`, `water`, `protected`; `pct_neighbor_natural` is the neighbor mean |
