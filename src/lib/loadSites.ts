import type { DegradedType, ProtectionStatus, Site } from '../types/site';
import { DEGRADED_TYPES, PROTECTION_STATUSES } from './labels';

const NUMERIC_FIELDS = [
  'score',
  'area_ha',
  'degraded_ha',
  'pct_degraded',
  'pct_cultivated',
  'pct_pasture',
  'pct_barren',
  'pct_developed_open',
  'pct_forest',
  'pct_wetland',
  'pct_other_natural',
  'pct_developed',
  'pct_water',
  'pct_neighbor_natural',
  'pct_protected',
] as const satisfies readonly (keyof Site)[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSite(value: unknown): value is Site {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.county === 'string' &&
    DEGRADED_TYPES.includes(value.dominant_degraded as DegradedType) &&
    PROTECTION_STATUSES.includes(value.protection as ProtectionStatus) &&
    NUMERIC_FIELDS.every((field) => typeof value[field] === 'number')
  );
}

/** Pull site attributes out of a GeoJSON FeatureCollection, rejecting malformed input. */
export function parseSites(geojson: unknown): Site[] {
  if (!isRecord(geojson) || !Array.isArray(geojson.features)) {
    throw new Error('Site data is not a GeoJSON FeatureCollection.');
  }
  const features: unknown[] = geojson.features;
  const sites = features.map((f) => (isRecord(f) ? f.properties : undefined));
  const bad = sites.findIndex((s) => !isSite(s));
  if (bad !== -1) throw new Error(`Site data has an invalid feature at index ${bad}.`);
  return sites as Site[];
}

export interface LoadedSites {
  sites: Site[];
  /** Object URL of the same GeoJSON, so the map layer reuses the download. */
  geojsonUrl: string;
}

export async function fetchSites(url: string, signal?: AbortSignal): Promise<LoadedSites> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load site data (HTTP ${response.status}).`);
  const text = await response.text();
  const sites = parseSites(JSON.parse(text) as unknown);
  const geojsonUrl = URL.createObjectURL(new Blob([text], { type: 'application/geo+json' }));
  return { sites, geojsonUrl };
}
