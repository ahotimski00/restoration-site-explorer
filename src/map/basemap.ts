/** Which basemap to use, decided from the (optional) ArcGIS API key. */
export type BasemapChoice = { kind: 'arcgis'; styleId: string; apiKey: string } | { kind: 'osm' };

export const ARCGIS_BASEMAP_STYLE = 'arcgis/topographic';

/** An ArcGIS basemap style needs a key; without one, fall back to OpenStreetMap. */
export function chooseBasemap(apiKey: string | undefined): BasemapChoice {
  const key = apiKey?.trim();
  return key ? { kind: 'arcgis', styleId: ARCGIS_BASEMAP_STYLE, apiKey: key } : { kind: 'osm' };
}
