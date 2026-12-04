# Architecture notes

How the front end is put together, and why.

## 1. Where state lives

All app state is in `App.tsx`, in three `useState` hooks:

| State         | Type             | Owner                                         |
| ------------- | ---------------- | --------------------------------------------- |
| `filters`     | `Filters`        | sidebar filter controls                       |
| `selectedId`  | `string \| null` | map clicks, Top sites list, assistant actions |
| `zoomRequest` | `{ id } \| null` | Top sites list, assistant actions             |

Everything else is **derived** with `useMemo`, never stored twice:

- `filtered`: `filterSites(sites, filters)`, used by the charts, counts, Top
  sites list and assistant context.
- `where`: `filtersToWhere(filters)`, the same filters as an SQL clause for the
  map.
- `selected`: looked up from `selectedId` in a `Map` of sites by id.

**Why no Redux, Zustand or Context:** the state is small, has one owner, and
flows down at most two levels. Prop drilling here is explicit and easy to
follow. A store would be worth it if several distant components started
writing the same state (for example, an assistant that edits filters from
another route).

**Why `zoomRequest` is an object:** zooming is an event, not a value.
Selecting the same site twice should zoom twice, so each request is a new
object and the effect runs on identity change.

## 2. How the map and React stay in sync

The ArcGIS `MapView` is a large, imperative object with its own rendering loop.
React must not re-create it on every render. The rule here: **React owns the
state, the map is a view of it.**

- **Lifecycle.** `useMapView` (in `src/map/`) creates the view once in an
  effect, keeps it in state, and destroys it in the cleanup function. The
  cleanup also handles React 18 StrictMode, which mounts components twice in
  development.
- **React to map (one way).** `useSitesLayer` takes props and pushes them into
  the map in effects:
  - `where` → `layerView.filter = new FeatureFilter({ where })`
  - `selectedId` → `layerView.highlight(objectIds)`, removed in cleanup
  - `zoomRequest` → `view.goTo(geometry)`, aborted if a new request arrives
- **Map to React (events).** A map click runs a `hitTest` and calls
  `onSelect(id)`. React updates `selectedId`, which flows back down and moves
  the highlight. The map never keeps its own idea of what is selected.
- **Stale closures.** The click handler is registered once per layer, so it
  reads the latest `onSelect` from a ref instead of capturing the first one.
- **One download.** `useSites` fetches the GeoJSON once, parses and validates
  the attributes for React, then gives the map an object URL of the same text,
  so the browser doesn't download 4.3 MB twice.
- **Mutation lives in `src/map/`.** Setting `layerView.filter` is a mutation of
  an SDK object, so it sits in a plain helper (`applyLayerFilter`) rather than
  inside a hook, which keeps the React lint rules meaningful.

## 3. Map and charts can never disagree

The charts use a TypeScript predicate (`matchesFilters`), and the map uses an
SQL `where` clause applied on the GPU. Two representations of one rule can
drift apart, so `filters.test.ts` includes a tiny evaluator for the generated
SQL and checks both select the same sites across several filter combinations.

Filtering the map with `layerView.filter` (not `definitionExpression`) means
the layer is never re-queried or reloaded: features are already on the
client, and filtering just hides them.

## 4. The assistant seam

`src/types/assistant.ts` defines what an assistant can see and do:

- `AssistantProvider.ask(question, context)` returns `{ text, actions? }`.
- `context` holds the region, current filters, selected site and visible
  sites.
- `actions` are **data**: `setFilters`, `selectSite`, `clearSelection`.
  `applyAssistantActions` is a pure reducer that turns them into new app
  state, ignoring unknown site ids.

The provider is injected in `main.tsx` (`placeholderAssistant` today), so
connecting a real agent means writing one object that calls a backend. Actions
as data keep the app in control: an agent can only do what the reducer allows,
and every action is unit-tested.

## 5. Accessibility decisions

- Hexagons can't be reached by keyboard on a canvas, so the **Top sites** list
  is the keyboard path to selection. The map region has hidden help text
  saying so.
- Opening details moves focus to its heading. Closing returns focus to the
  Filters heading. Escape closes.
- Charts are canvases, so each has `role="img"` and an `aria-label` listing
  its values.
- The filtered count is an `aria-live` region, so screen readers hear the
  result of each filter change.
- Zoom animation is skipped when `prefers-reduced-motion` is set.

## 6. Data and testing

- `parseSites` validates every feature at load (types, enum values) and
  fails with a clear message instead of rendering bad data.
- Unit tests cover pure logic only: filters and the SQL builder, score
  classes and formatting, summary text, chart aggregation, GeoJSON parsing,
  basemap choice and the assistant reducer. Map behavior was checked by hand
  in the browser.

## Status

- **Done:** data pipeline, map, legend, details, filters, charts, assistant
  placeholder, accessibility pass, CI and Pages deploy.
- **Known issues:** the ArcGIS basemap path has only been tested without a
  key; layouts below 768 px stack but were not tuned; no screen reader test
  yet.
- **Next:** see the Roadmap in the README.
