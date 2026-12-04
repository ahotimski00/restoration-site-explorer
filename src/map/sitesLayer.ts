import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import ClassBreaksRenderer from '@arcgis/core/renderers/ClassBreaksRenderer';
import SimpleFillSymbol from '@arcgis/core/symbols/SimpleFillSymbol';
import { SCORE_CLASSES } from '../lib/scoreClasses';

export const SITES_LAYER_ID = 'restoration-sites';

function scoreRenderer(): ClassBreaksRenderer {
  return new ClassBreaksRenderer({
    field: 'score',
    classBreakInfos: SCORE_CLASSES.map((c) => ({
      minValue: c.min,
      maxValue: c.max,
      label: `${c.min}-${c.max} ${c.label}`,
      symbol: new SimpleFillSymbol({
        color: c.color,
        outline: { color: [60, 60, 60, 0.35], width: 0.4 },
      }),
    })),
  });
}

/** Hexagon layer for the site GeoJSON, colored by opportunity score. */
export function createSitesLayer(url: string): GeoJSONLayer {
  return new GeoJSONLayer({
    id: SITES_LAYER_ID,
    url,
    title: 'Candidate restoration sites',
    outFields: ['id', 'score'],
    renderer: scoreRenderer(),
    opacity: 0.85,
  });
}
