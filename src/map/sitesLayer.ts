import GeoJSONLayer from '@arcgis/core/layers/GeoJSONLayer';
import FeatureFilter from '@arcgis/core/layers/support/FeatureFilter';
import type GeoJSONLayerView from '@arcgis/core/views/layers/GeoJSONLayerView';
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

/** Show only features matching `where`. Runs on the client; the layer is not reloaded. */
export function applyLayerFilter(layerView: GeoJSONLayerView, where: string): void {
  layerView.filter = new FeatureFilter({ where });
}
