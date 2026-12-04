import { useCallback, useMemo, useState } from 'react';
import { MapPanel } from './components/MapPanel';
import { SiteDetails } from './components/SiteDetails';
import { useSites } from './lib/useSites';

export function App() {
  const { status, sites, geojsonUrl, error } = useSites();
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
      <aside className="sidebar" aria-label="Site details and filters">
        {selected ? (
          <SiteDetails site={selected} onClose={clearSelection} />
        ) : (
          <div className="intro">
            <p>
              Each hexagon (about 74 ha) mixes converted land, such as cropland or pasture, with
              nearby forest or wetland. Color shows its restoration opportunity score.
            </p>
            {status === 'ready' && (
              <p className="intro__count">
                {sites.length.toLocaleString()} candidate sites. Select a hexagon on the map to see
                why it was flagged.
              </p>
            )}
          </div>
        )}
      </aside>
      <main className="main">
        <MapPanel
          dataStatus={status}
          dataError={error}
          geojsonUrl={geojsonUrl}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </main>
    </div>
  );
}
