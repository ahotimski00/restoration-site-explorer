import { useEffect, useRef, useState } from 'react';
import type MapView from '@arcgis/core/views/MapView';
import { createMapView } from './createMapView';

export type MapStatus = 'loading' | 'ready' | 'error';

export interface UseMapViewResult {
  containerRef: React.RefObject<HTMLDivElement>;
  view: MapView | null;
  status: MapStatus;
  error: string | null;
  usingFallbackBasemap: boolean;
}

/**
 * Owns the ArcGIS MapView lifecycle: create on mount, destroy on unmount.
 * React never re-renders the map; it only holds a reference to the view.
 */
export function useMapView(apiKey: string | undefined): UseMapViewResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView | null>(null);
  const [status, setStatus] = useState<MapStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [usingFallbackBasemap, setUsingFallbackBasemap] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let created: MapView | null = null;

    createMapView(container, apiKey)
      .then((handle) => {
        created = handle.view;
        if (cancelled) {
          handle.view.destroy();
          return;
        }
        setView(handle.view);
        setUsingFallbackBasemap(handle.usingFallbackBasemap);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'The map failed to load.');
        setStatus('error');
      });

    return () => {
      cancelled = true;
      created?.destroy();
      setView(null);
    };
  }, [apiKey]);

  return { containerRef, view, status, error, usingFallbackBasemap };
}
