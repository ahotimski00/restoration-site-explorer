import { useCallback, useMemo, useState } from 'react';
import { AssistantPanel } from './components/AssistantPanel';
import { ChartPanel } from './components/ChartPanel';
import { FilterPanel } from './components/FilterPanel';
import { MapPanel } from './components/MapPanel';
import { SiteDetails } from './components/SiteDetails';
import { TopSites } from './components/TopSites';
import { applyAssistantActions } from './lib/assistant/applyActions';
import { DEFAULT_FILTERS, filterSites, filtersToWhere, matchesFilters } from './lib/filters';
import { useSites } from './lib/useSites';
import type { AssistantAction, AssistantContext, AssistantProvider } from './types/assistant';
import type { Filters } from './types/filters';

const REGION = 'New Jersey';

interface Props {
  assistant: AssistantProvider;
}

export function App({ assistant }: Props) {
  const { status, sites, geojsonUrl, error } = useSites();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoomRequest, setZoomRequest] = useState<{ id: string } | null>(null);

  // Derived state: the filtered list (charts) and the where clause (map) both
  // come from the same `filters` object, so they cannot disagree.
  const filtered = useMemo(() => filterSites(sites, filters), [sites, filters]);
  const where = useMemo(() => filtersToWhere(filters), [filters]);
  const sitesById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);
  const selected = selectedId ? (sitesById.get(selectedId) ?? null) : null;

  const selectAndZoom = useCallback((id: string) => {
    setSelectedId(id);
    setZoomRequest({ id });
  }, []);

  const closeDetails = useCallback(() => {
    setSelectedId(null);
    // Return keyboard focus to the sidebar once the filters re-render.
    requestAnimationFrame(() => {
      document.getElementById('filters-heading')?.focus();
    });
  }, []);

  const assistantContext = useMemo<AssistantContext>(
    () => ({
      region: REGION,
      filters,
      selectedSite: selected,
      visibleSites: filtered,
      totalSites: sites.length,
    }),
    [filters, selected, filtered, sites.length],
  );

  const handleAssistantActions = useCallback(
    (actions: readonly AssistantAction[]) => {
      const next = applyAssistantActions({ filters, selectedId }, actions, (id) =>
        sitesById.has(id),
      );
      setFilters(next.filters);
      if (next.selectedId && next.selectedId !== selectedId) selectAndZoom(next.selectedId);
      else setSelectedId(next.selectedId);
    },
    [filters, selectedId, sitesById, selectAndZoom],
  );

  return (
    <div className="app">
      <a href="#sidebar" className="skip-link">
        Skip to filters and site list
      </a>
      <header className="app-header">
        <h1>Restoration Site Explorer</h1>
        <p className="app-subtitle">Candidate ecological restoration sites in {REGION}</p>
      </header>
      <aside id="sidebar" className="sidebar" aria-label="Site details, filters and charts">
        <div className="sidebar__scroll">
          {selected ? (
            <SiteDetails
              site={selected}
              hiddenByFilters={!matchesFilters(selected, filters)}
              onClose={closeDetails}
            />
          ) : (
            <>
              <p className="intro">
                Each hexagon (about 74 ha) mixes converted land, such as cropland or pasture, with
                nearby forest or wetland. Color shows its restoration opportunity score. Select a
                hexagon, or pick one from Top sites, to see why it was flagged.
              </p>
              <FilterPanel filters={filters} onChange={setFilters} />
              {status === 'ready' && (
                <>
                  <ChartPanel sites={filtered} totalSites={sites.length} />
                  <TopSites sites={filtered} onSelect={selectAndZoom} />
                </>
              )}
            </>
          )}
        </div>
        <AssistantPanel
          provider={assistant}
          context={assistantContext}
          onActions={handleAssistantActions}
        />
      </aside>
      <main className="main">
        <MapPanel
          dataStatus={status}
          dataError={error}
          geojsonUrl={geojsonUrl}
          selectedId={selectedId}
          where={where}
          zoomRequest={zoomRequest}
          onSelect={setSelectedId}
        />
      </main>
    </div>
  );
}
