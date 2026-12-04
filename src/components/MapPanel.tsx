import { useMapView } from '../map/useMapView';

const API_KEY = import.meta.env.VITE_ARCGIS_API_KEY;

export function MapPanel() {
  const { containerRef, status, error, usingFallbackBasemap } = useMapView(API_KEY);

  return (
    <section className="map-panel" aria-label="Map of candidate restoration sites">
      <div ref={containerRef} className="map-view" />
      {status === 'loading' && (
        <div className="map-overlay" role="status">
          Loading map…
        </div>
      )}
      {status === 'error' && (
        <div className="map-overlay map-overlay--error" role="alert">
          <strong>The map could not load.</strong>
          <span>{error}</span>
        </div>
      )}
      {status === 'ready' && usingFallbackBasemap && (
        <p className="basemap-note">Basemap: OpenStreetMap (no ArcGIS key set)</p>
      )}
    </section>
  );
}
