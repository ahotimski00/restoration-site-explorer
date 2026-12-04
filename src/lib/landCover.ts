import type { Site } from '../types/site';

export interface LandCoverGroup {
  key: keyof Site & `pct_${string}`;
  label: string;
  color: string;
  degraded: boolean;
}

/** Land cover groups in display order, with NLCD-style colors. */
export const LAND_COVER_GROUPS: readonly LandCoverGroup[] = [
  { key: 'pct_cultivated', label: 'Cultivated crops', color: '#ab6c28', degraded: true },
  { key: 'pct_pasture', label: 'Pasture / hay', color: '#dcd939', degraded: true },
  { key: 'pct_barren', label: 'Barren', color: '#b3ac9f', degraded: true },
  { key: 'pct_developed_open', label: 'Developed open space', color: '#e8c9c3', degraded: true },
  { key: 'pct_forest', label: 'Forest', color: '#38814e', degraded: false },
  { key: 'pct_wetland', label: 'Wetland', color: '#6c9fb8', degraded: false },
  { key: 'pct_other_natural', label: 'Shrub / grassland', color: '#ccb879', degraded: false },
  { key: 'pct_developed', label: 'Developed', color: '#c25a4c', degraded: false },
  { key: 'pct_water', label: 'Open water', color: '#476ba1', degraded: false },
];
