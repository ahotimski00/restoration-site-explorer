export type DegradedType = 'cultivated' | 'pasture' | 'barren' | 'developed_open';
export type ProtectionStatus = 'gap12' | 'gap3' | 'gap4' | 'unprotected';

/** One candidate site (an H3 hexagon), as written by pipeline/build_sites.py. */
export interface Site {
  id: string;
  score: number;
  county: string;
  area_ha: number;
  degraded_ha: number;
  dominant_degraded: DegradedType;
  protection: ProtectionStatus;
  pct_degraded: number;
  pct_cultivated: number;
  pct_pasture: number;
  pct_barren: number;
  pct_developed_open: number;
  pct_forest: number;
  pct_wetland: number;
  pct_other_natural: number;
  pct_developed: number;
  pct_water: number;
  pct_neighbor_natural: number;
  pct_protected: number;
}

export type LoadStatus = 'loading' | 'ready' | 'error';
