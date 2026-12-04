import esriConfig from '@arcgis/core/config';
import Basemap from '@arcgis/core/Basemap';
import EsriMap from '@arcgis/core/Map';
import MapView from '@arcgis/core/views/MapView';
import OpenStreetMapLayer from '@arcgis/core/layers/OpenStreetMapLayer';
import { chooseBasemap } from './basemap';
import { INITIAL_CENTER, INITIAL_ZOOM } from './config';

export interface MapViewHandle {
  view: MapView;
  /** True when the app is showing the keyless OpenStreetMap fallback. */
  usingFallbackBasemap: boolean;
}

function osmBasemap(): Basemap {
  // Muted so the score colors stand out against OSM's green parks.
  const osm = new OpenStreetMapLayer({ effect: 'grayscale(90%) opacity(75%)' });
  return new Basemap({ baseLayers: [osm], title: 'OpenStreetMap' });
}

/**
 * Create the map and view inside `container`. If an API key is set but the
 * ArcGIS basemap fails to load (bad key, network), swap to OpenStreetMap.
 */
export async function createMapView(
  container: HTMLDivElement,
  apiKey: string | undefined,
): Promise<MapViewHandle> {
  const choice = chooseBasemap(apiKey);
  let basemap: Basemap | string = osmBasemap();
  let usingFallbackBasemap = choice.kind === 'osm';

  if (choice.kind === 'arcgis') {
    esriConfig.apiKey = choice.apiKey;
    const styled = Basemap.fromId(choice.styleId);
    try {
      if (!styled) throw new Error(`Unknown basemap ${choice.styleId}`);
      await styled.load();
      basemap = styled;
    } catch (err) {
      console.warn('ArcGIS basemap failed to load; using OpenStreetMap instead.', err);
      usingFallbackBasemap = true;
    }
  }

  const view = new MapView({
    container,
    map: new EsriMap({ basemap }),
    center: INITIAL_CENTER,
    zoom: INITIAL_ZOOM,
    constraints: { minZoom: 6, snapToZoom: false },
  });
  await view.when();
  return { view, usingFallbackBasemap };
}
