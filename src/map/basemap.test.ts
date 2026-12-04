import { describe, expect, it } from 'vitest';
import { ARCGIS_BASEMAP_STYLE, chooseBasemap } from './basemap';

describe('chooseBasemap', () => {
  it('uses the ArcGIS style when a key is set', () => {
    expect(chooseBasemap('abc123')).toEqual({
      kind: 'arcgis',
      styleId: ARCGIS_BASEMAP_STYLE,
      apiKey: 'abc123',
    });
  });

  it.each([undefined, '', '   '])('falls back to OpenStreetMap for %j', (key) => {
    expect(chooseBasemap(key)).toEqual({ kind: 'osm' });
  });
});
