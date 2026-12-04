import { useEffect, useState } from 'react';
import type { LoadStatus, Site } from '../types/site';
import { fetchSites } from './loadSites';

export const SITES_URL = `${import.meta.env.BASE_URL}data/sites.geojson`;

export interface UseSitesResult {
  status: LoadStatus;
  sites: Site[];
  geojsonUrl: string | null;
  error: string | null;
}

/** Fetch the site GeoJSON once; expose parsed attributes for React and a URL for the map. */
export function useSites(url: string = SITES_URL): UseSitesResult {
  const [state, setState] = useState<UseSitesResult>({
    status: 'loading',
    sites: [],
    geojsonUrl: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    fetchSites(url, controller.signal)
      .then(({ sites, geojsonUrl }) => {
        objectUrl = geojsonUrl;
        setState({ status: 'ready', sites, geojsonUrl, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message = err instanceof Error ? err.message : 'Could not load site data.';
        setState({ status: 'error', sites: [], geojsonUrl: null, error: message });
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return state;
}
