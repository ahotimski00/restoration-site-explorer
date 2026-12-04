import { useEffect, useRef, useState } from 'react';
import type MapView from '@arcgis/core/views/MapView';
import type GeoJSONLayerView from '@arcgis/core/views/layers/GeoJSONLayerView';
import type { LoadStatus } from '../types/site';
import { applyLayerFilter, createSitesLayer } from './sitesLayer';

interface Options {
  view: MapView | null;
  geojsonUrl: string | null;
  selectedId: string | null;
  /** SQL where clause from the sidebar filters, applied on the client. */
  where: string;
  onSelect: (id: string | null) => void;
}

export interface UseSitesLayerResult {
  layerView: GeoJSONLayerView | null;
  status: LoadStatus;
}

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Adds the sites layer to the view and keeps it in sync with React:
 * map clicks report a site id up through `onSelect`, and the `selectedId`
 * prop drives the highlight. The map never stores selection itself.
 */
export function useSitesLayer({
  view,
  geojsonUrl,
  selectedId,
  where,
  onSelect,
}: Options): UseSitesLayerResult {
  const [layerView, setLayerView] = useState<GeoJSONLayerView | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  // The click handler is registered once; read the latest callback from a ref.
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!view || !geojsonUrl) return;
    const layer = createSitesLayer(geojsonUrl);
    view.map?.add(layer);
    let cancelled = false;

    view
      .whenLayerView(layer)
      .then((lv) => {
        if (cancelled) return;
        setLayerView(lv);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });

    const clickHandle = view.on('click', (event) => {
      void view.hitTest(event, { include: [layer] }).then((hit) => {
        const graphic = hit.results.find((r) => r.type === 'graphic')?.graphic;
        // ArcGIS types attributes as `any`; narrow before use.
        const attributes: unknown = graphic?.attributes;
        const id =
          typeof attributes === 'object' && attributes !== null && 'id' in attributes
            ? attributes.id
            : null;
        onSelectRef.current(typeof id === 'string' ? id : null);
      });
    });

    return () => {
      cancelled = true;
      clickHandle.remove();
      view.map?.remove(layer);
      layer.destroy();
      setLayerView(null);
      setStatus('loading');
    };
  }, [view, geojsonUrl]);

  useEffect(() => {
    if (!layerView) return;
    applyLayerFilter(layerView, where);
  }, [layerView, where]);

  useEffect(() => {
    if (!layerView || !selectedId) return;
    let handle: { remove: () => void } | null = null;
    let cancelled = false;
    void layerView.queryObjectIds({ where: `id = ${sqlString(selectedId)}` }).then((ids) => {
      if (!cancelled) handle = layerView.highlight(ids);
    });
    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, [layerView, selectedId]);

  return { layerView, status };
}
