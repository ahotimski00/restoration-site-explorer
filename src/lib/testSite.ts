import type { Site } from '../types/site';

/** A realistic site for tests; override fields per case. */
export function makeSite(overrides: Partial<Site> = {}): Site {
  return {
    id: '882a1371edfffff',
    score: 72,
    county: 'Burlington',
    area_ha: 73.4,
    degraded_ha: 33.8,
    dominant_degraded: 'cultivated',
    protection: 'unprotected',
    pct_degraded: 46,
    pct_cultivated: 30,
    pct_pasture: 10,
    pct_barren: 0,
    pct_developed_open: 6,
    pct_forest: 32,
    pct_wetland: 12,
    pct_other_natural: 2,
    pct_developed: 6,
    pct_water: 2,
    pct_neighbor_natural: 64,
    pct_protected: 0,
    ...overrides,
  };
}
