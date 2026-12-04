import type { Site } from '../types/site';
import { LAND_COVER_GROUPS, type LandCoverGroup } from './landCover';

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

/** Count sites per score bin: 0-9, 10-19, ..., 90-100 (the last bin includes 100). */
export function scoreHistogram(sites: readonly Site[], binSize = 10): HistogramBin[] {
  const nBins = Math.ceil(100 / binSize);
  const bins: HistogramBin[] = Array.from({ length: nBins }, (_, i) => {
    const min = i * binSize;
    const max = i === nBins - 1 ? 100 : min + binSize - 1;
    return { label: `${min}-${max}`, min, max, count: 0 };
  });
  for (const site of sites) {
    const index = Math.min(nBins - 1, Math.max(0, Math.floor(site.score / binSize)));
    const bin = bins[index];
    if (bin) bin.count += 1;
  }
  return bins;
}

export interface LandCoverTotal {
  group: LandCoverGroup;
  hectares: number;
}

/** Total hectares of each land cover group across the sites (share x hexagon area). */
export function landCoverTotals(sites: readonly Site[]): LandCoverTotal[] {
  return LAND_COVER_GROUPS.map((group) => ({
    group,
    hectares: sites.reduce((sum, s) => sum + (s[group.key] / 100) * s.area_ha, 0),
  }));
}

export function totalDegradedHa(sites: readonly Site[]): number {
  return sites.reduce((sum, s) => sum + s.degraded_ha, 0);
}
