import type { DegradedType, ProtectionStatus } from '../types/site';

export const DEGRADED_TYPES: readonly DegradedType[] = [
  'cultivated',
  'pasture',
  'barren',
  'developed_open',
];

export const DEGRADED_LABELS: Record<DegradedType, string> = {
  cultivated: 'Cultivated crops',
  pasture: 'Pasture / hay',
  barren: 'Barren land',
  developed_open: 'Developed open space',
};

export const PROTECTION_STATUSES: readonly ProtectionStatus[] = [
  'gap12',
  'gap3',
  'gap4',
  'unprotected',
];

export const PROTECTION_LABELS: Record<ProtectionStatus, string> = {
  gap12: 'GAP 1-2: managed for biodiversity',
  gap3: 'GAP 3: multiple use',
  gap4: 'GAP 4: no known mandate',
  unprotected: 'Unprotected',
};
