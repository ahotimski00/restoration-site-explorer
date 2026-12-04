# Restoration Site Explorer

An interactive map of candidate ecological restoration sites in New Jersey.
Each site is a ~74 ha hexagon where converted land (cropland, pasture, barren
ground, developed open space) sits next to forest or wetland. Filter the
sites, click one to see why it was flagged, and watch the summary charts
update with the filters.

**Live app:** https://ahotimski00.github.io/restoration-site-explorer/

![Restoration Site Explorer showing scored hexagons over New Jersey with the filter sidebar and legend](docs/screenshot.png)

<details>
<summary>Demo (14 s GIF): filter, pick a top site, ask the assistant</summary>

![Animated demo: unchecking developed open space, raising the minimum score with the keyboard, scrolling to the charts, opening the top site, and sending a question to the placeholder assistant](docs/demo.gif)

</details>

## What it does

- **Map:** 7,247 candidate sites on an ArcGIS map, colored by a 0-100
  restoration opportunity score, with a legend.
- **Filters:** score range, minimum converted area, protection status (PAD-US
  GAP status) and main converted land type. The map and charts update together.
- **Site details:** click a hexagon (or pick one from the Top sites list) for
  its score, land cover breakdown, protection status and a short
  plain-English "why this site" summary built from its attributes.
- **Charts:** score distribution and total land cover area for the filtered
  sites.
- **Assistant panel:** a collapsed "Ask the assistant" panel with a typed
  `AssistantProvider` interface, ready for an LLM agent. Nothing is connected
  yet and no model is called.
- **Accessible:** keyboard reachable (skip link, Top sites list, focus
  management), labeled controls, screen reader text for charts, reduced
  motion support, and a layout that works down to tablet width.

## Stack

- Vite, React 18, TypeScript (strict, no `any`)
- ArcGIS Maps SDK for JavaScript 5 (`@arcgis/core`): `MapView`,
  `GeoJSONLayer`, class-breaks renderer, client-side `FeatureFilter`
- Chart.js via `react-chartjs-2`
- Vitest, ESLint (typescript-eslint strict), Prettier
- GitHub Actions deploying to GitHub Pages
- Data pipeline in Python: H3, [cogsieve](https://github.com/ahotimski00/cogsieve)
  (exactextract), geopandas, rasterio

## Run it locally

Requires Node 22 or newer.

```bash
npm install
cp .env.example .env   # optional: add an ArcGIS API key
npm run dev
```

Without `VITE_ARCGIS_API_KEY` the app uses a muted OpenStreetMap basemap. With
a key it uses the Esri light gray basemap. Keys are visible in the browser
bundle, so use one restricted to basemaps and to your site's referrer.

Other scripts: `npm test`, `npm run lint`, `npm run typecheck`,
`npm run format:check`, `npm run build`, and `npm run demo:record` (re-records
`docs/demo.gif` and `docs/screenshot.png` with headless Chrome and ffmpeg while
the dev server runs).

The site data is committed at `public/data/sites.geojson` (4.3 MB). To
rebuild it, see [pipeline/README.md](pipeline/README.md).

## Data sources

| Data              | Source                                                                         |
| ----------------- | ------------------------------------------------------------------------------ |
| Land cover        | USGS Annual NLCD Collection 1, 2024 land cover (30 m Cloud-Optimized GeoTIFF)  |
| Protection status | USGS PAD-US 4.1, New Jersey state file (fee, easement and designation records) |
| Boundaries        | US Census cartographic boundary files, 2024                                    |
| Hexagon grid      | H3 resolution 8                                                                |

All are public domain US government data, except H3 (Apache 2.0). Exact URLs,
versions and processing steps are in [pipeline/README.md](pipeline/README.md).

## Scoring method

Sites are hexagons that are at least 25% converted land, at most 40%
developed, and have forest or wetland inside them (at least 15%) or around
them (at least 25% across the six neighboring hexagons). Each one gets:

```
raw   = 0.45 * converted share
      + 0.40 * forest and wetland share of the six neighbors
      + 0.15 * wetland share of the hexagon and its neighbors
score = raw rescaled to 0-100 across all sites
```

In words: more land to restore, better connection to existing habitat, and
signs of wet soils all raise the score.

### Limitations

- **Land cover is not land condition.** "Converted" says nothing about soils,
  hydrology, invasive species, or whether a farm is in productive use.
- **No ownership, cost or feasibility** data is included.
- **Hexagons are not project boundaries.** Real projects follow parcels and
  fields.
- **The weights are a judgment call,** chosen to be simple and explainable,
  not fit to restoration outcomes.
- **Scores are relative** to the sites in this region and run.
- **GAP 4 protection** includes farmland easements that block development but
  do not protect habitat.
- **One year of land cover** (2024); no change over time.

## Project structure

```
src/
  components/   React UI: map panel, filters, charts, details, assistant
  map/          ArcGIS setup, sites layer, React hooks that sync the map
  lib/          Pure logic: filters, formatting, summaries, chart data, loading
  types/        Site, Filters and Assistant types
pipeline/       Python data pipeline that builds public/data/sites.geojson
```

[NOTES.md](NOTES.md) explains the main design decisions: where state lives,
how the map and React stay in sync, and how an assistant would plug in.

## Roadmap

- **AI assistant:** connect an `AssistantProvider` backed by a tool-using
  LLM agent that can answer questions about the sites ("Which unprotected
  sites border the largest forests?") and act on the map through typed
  actions (set filters, select a site).
- **More regions:** make the region a pipeline setting and let the app switch
  between prebuilt regions.
- **Better inputs:** soils (SSURGO hydric soils), floodplains, and parcel
  boundaries to move from land cover screening toward project feasibility.
- **Change over time:** use the Annual NLCD record (1985 to 2024) to flag
  recently converted land.

## License

MIT, see [LICENSE](LICENSE). Data sources keep their own terms.
