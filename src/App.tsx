import { useCallback, useMemo, useState } from 'react';
import { ChartPanel } from './components/ChartPanel';
import { FilterPanel } from './components/FilterPanel';
import { MapPanel } from './components/MapPanel';
import { SiteDetails } from './components/SiteDetails';
import { DEFAULT_FILTERS, filterSites, filtersToWhere, matchesFilters } from './lib/filters';
import { useSites } from './lib/useSites';
import type { Filters } from './types/filters';

export function App() {
  const { status, sites, geojsonUrl, error } = useSites();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Derived state: the filtered list (charts) and the where clause (map) both
  // come from the same `filters` object, so they cannot disagree.
  const filtered = useMemo(() => filterSites(sites, filters), [sites, filters]);
  const where = useMemo(() => filtersToWhere(filters), [filters]);
  const sitesById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);
  const selected = selectedId ? sitesById.get(selectedId) : undefined;

  const clearSelection = useCallback(() => {
    setSelectedId(null);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Restoration Site Explorer</h1>
        <p className="app-subtitle">Candidate ecological restoration sites in New Jersey</p>
      </header>
      <aside className="sidebar" aria-label="Site details, filters and charts">
        {selected ? (
          <SiteDetails
            site={selected}
            hiddenByFilters={!matchesFilters(selected, filters)}
            onClose={clearSelection}
          />
        ) : (
          <>
            <p className="intro">
              Each hexagon (about 74 ha) mixes converted land, such as cropland or pasture, with
              nearby forest or wetland. Color shows its restoration opportunity score. Select a
              hexagon to see why it was flagged.
            </p>
            <FilterPanel filters={filters} onChange={setFilters} />
            {status === 'ready' && <ChartPanel sites={filtered} totalSites={sites.length} />}
          </>
        )}
      </aside>
      <main className="main">
        <MapPanel
          dataStatus={status}
          dataError={error}
          geojsonUrl={geojsonUrl}
          selectedId={selectedId}
          where={where}
          onSelect={setSelectedId}
        />
      </main>
    </div>
  );
}
