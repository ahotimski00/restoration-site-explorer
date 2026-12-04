import type { Filters } from '../types/filters';
import type { Site } from '../types/site';
import { DEGRADED_TYPES, PROTECTION_STATUSES } from './labels';

export const DEFAULT_FILTERS: Filters = {
  scoreMin: 0,
  scoreMax: 100,
  minDegradedHa: 0,
  protection: PROTECTION_STATUSES,
  degradedTypes: DEGRADED_TYPES,
};

/** Client-side predicate used for counts and charts. Must agree with `filtersToWhere`. */
export function matchesFilters(site: Site, f: Filters): boolean {
  return (
    site.score >= f.scoreMin &&
    site.score <= f.scoreMax &&
    site.degraded_ha >= f.minDegradedHa &&
    f.protection.includes(site.protection) &&
    f.degradedTypes.includes(site.dominant_degraded)
  );
}

export function filterSites(sites: readonly Site[], f: Filters): Site[] {
  return sites.filter((s) => matchesFilters(s, f));
}

function sqlList(values: readonly string[]): string {
  return values.map((v) => `'${v.replaceAll("'", "''")}'`).join(', ');
}

/**
 * The same filters as an ArcGIS SQL where clause, applied to the layer view so
 * the map filters on the GPU without re-querying or re-creating the layer.
 */
export function filtersToWhere(f: Filters): string {
  const clauses: string[] = [];
  if (f.scoreMin > 0) clauses.push(`score >= ${f.scoreMin}`);
  if (f.scoreMax < 100) clauses.push(`score <= ${f.scoreMax}`);
  if (f.minDegradedHa > 0) clauses.push(`degraded_ha >= ${f.minDegradedHa}`);

  const setClause = (field: string, selected: readonly string[], all: readonly string[]) => {
    if (selected.length === 0) clauses.push('1 = 0');
    else if (selected.length < all.length) clauses.push(`${field} IN (${sqlList(selected)})`);
  };
  setClause('protection', f.protection, PROTECTION_STATUSES);
  setClause('dominant_degraded', f.degradedTypes, DEGRADED_TYPES);

  return clauses.length > 0 ? clauses.join(' AND ') : '1 = 1';
}

/** Number of filters that differ from the defaults, for the "Reset (n)" button. */
export function activeFilterCount(f: Filters): number {
  return [
    f.scoreMin !== DEFAULT_FILTERS.scoreMin || f.scoreMax !== DEFAULT_FILTERS.scoreMax,
    f.minDegradedHa !== DEFAULT_FILTERS.minDegradedHa,
    f.protection.length !== PROTECTION_STATUSES.length,
    f.degradedTypes.length !== DEGRADED_TYPES.length,
  ].filter(Boolean).length;
}

/** Add or remove one value from a list, keeping the canonical order of `all`. */
export function toggleValue<T>(selected: readonly T[], value: T, all: readonly T[]): T[] {
  const next = selected.includes(value)
    ? selected.filter((v) => v !== value)
    : [...selected, value];
  return all.filter((v) => next.includes(v));
}
