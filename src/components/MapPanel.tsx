import { useMapView } from '../map/useMapView';
import { useSitesLayer } from '../map/useSitesLayer';
import type { LoadStatus } from '../types/site';
import { Legend } from './Legend';

const API_KEY = import.meta.env.VITE_ARCGIS_API_KEY;

interface Props {
  dataStatus: LoadStatus;
  dataError: string | null;
  geojsonUrl: string | null;
  selectedId: string | null;
  where: string;
  zoomRequest: { id: string } | null;
  onSelect: (id: string | null) => void;
}

export function MapPanel({
  dataStatus,
  dataError,
  geojsonUrl,
  selectedId,
  where,
  zoomRequest,
  onSelect,
}: Props) {
  const { containerRef, view, status, error } = useMapView(API_KEY);
  const layer = useSitesLayer({
    view,
    geojsonUrl,
    selectedId,
    where,
    zoomRequest,
    onSelect,
  });

  const failure =
    status === 'error'
      ? (error ?? 'The map failed to load.')
      : dataStatus === 'error'
        ? (dataError ?? 'Site data failed to load.')
        : layer.status === 'error'
          ? 'The site layer failed to draw.'
          : null;
  const loading = !failure && (status === 'loading' || layer.status === 'loading');

  return (
    <section
      className="map-panel"
      aria-label="Map of candidate restoration sites"
      aria-describedby="map-help"
    >
      <p id="map-help" className="visually-hidden">
        Pan with the arrow keys and zoom with plus and minus. To choose a site with the keyboard,
        use the Top sites list in the sidebar.
      </p>
      <div ref={containerRef} className="map-view" />
      {loading && (
        <div className="map-overlay" role="status">
          {status === 'loading' ? 'Loading map…' : 'Loading sites…'}
        </div>
      )}
      {failure && (
        <div className="map-overlay map-overlay--error" role="alert">
          <strong>Something went wrong.</strong>
          <span>{failure}</span>
          <button
            type="button"
            className="button"
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload
          </button>
        </div>
      )}
      {status === 'ready' && <Legend />}
    </section>
  );
}
