"""Pipeline configuration: sources, region, class groups, thresholds and score weights."""

from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
CACHE_DIR = PIPELINE_DIR / "cache"
OUTPUT_PATH = PIPELINE_DIR.parent / "public" / "data" / "sites.geojson"

# ---- Region -----------------------------------------------------------------
STATE_ABBR = "NJ"
STATE_FIPS = "34"
H3_RESOLUTION = 8  # average cell area ~0.74 km2 (~74 ha)

# ---- Sources (all checked 2026-12-04) ----------------------------------------
CENSUS_STATES_URL = "https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip"
CENSUS_COUNTIES_URL = "https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_county_500k.zip"
# Public Source Cooperative mirror of the USGS requester-pays bucket
# s3://usgs-landcover/annual-nlcd/c1/v1/cu/mosaic/ (same file names).
NLCD_YEAR = 2024
NLCD_URL = (
    "https://data.source.coop/kylebarron/usgs-landcover/annual-nlcd/c1/v1/cu/mosaic/"
    f"Annual_NLCD_LndCov_{NLCD_YEAR}_CU_C1V1.tif"
)
PADUS_ZIP_URL = (
    "https://www.sciencebase.gov/catalog/file/get/6759abcfd34edfeb8710a004"
    "?name=PADUS4_1_State_NJ_GDB_KMZ.zip"
)
PADUS_GDB = CACHE_DIR / "PADUS4_1_StateNJ.gdb"
PADUS_LAYER = "PADUS4_1Comb_DOD_Trib_NGP_Fee_Desig_Ease_State_NJ"

# Equal-area CRS for all area math (CONUS Albers).
AREA_CRS = "EPSG:5070"

# ---- NLCD classes ------------------------------------------------------------
NLCD_CLASSES: dict[int, str] = {
    11: "water",
    12: "ice",
    21: "dev_open",
    22: "dev_low",
    23: "dev_med",
    24: "dev_high",
    31: "barren",
    41: "forest_deciduous",
    42: "forest_evergreen",
    43: "forest_mixed",
    52: "shrub",
    71: "grassland",
    81: "pasture",
    82: "cultivated",
    90: "wetland_woody",
    95: "wetland_emergent",
}
DEGRADED = {"cultivated": [82], "pasture": [81], "barren": [31], "developed_open": [21]}
FOREST = [41, 42, 43]
WETLAND = [90, 95]
DEVELOPED = [22, 23, 24]
OTHER_NATURAL = [52, 71]

# ---- Site selection and score ------------------------------------------------
MIN_DEGRADED_SHARE = 0.25  # hex must be at least this share degraded
MIN_NATURAL_IN_HEX = 0.15  # ...and have this much natural cover inside it
MIN_NATURAL_NEIGHBORS = 0.25  # ...or this much in the six neighboring hexes
MAX_DEVELOPED_SHARE = 0.40  # skip mostly built-up hexes

SCORE_WEIGHTS = {"degraded": 0.45, "neighbor_natural": 0.40, "wetland": 0.15}

# A hex is labeled with the most protective GAP status covering at least this share.
MIN_PROTECTED_SHARE = 0.10
