import { describe, expect, it } from 'vitest';
import type { Filters } from '../types/filters';
import type { Site } from '../types/site';
import {
  activeFilterCount,
  DEFAULT_FILTERS,
  filterSites,
  filtersToWhere,
  matchesFilters,
  toggleValue,
} from './filters';
import { makeSite } from './testSite';

const sites: Site[] = [
  makeSite({
    id: 'a',
    score: 90,
    degraded_ha: 60,
    protection: 'unprotected',
    dominant_degraded: 'cultivated',
  }),
  makeSite({
    id: 'b',
    score: 50,
    degraded_ha: 30,
    protection: 'gap12',
    dominant_degraded: 'pasture',
  }),
  makeSite({
    id: 'c',
    score: 20,
    degraded_ha: 20,
    protection: 'gap4',
    dominant_degraded: 'developed_open',
  }),
  makeSite({
    id: 'd',
    score: 65,
    degraded_ha: 45,
    protection: 'gap3',
    dominant_degraded: 'barren',
  }),
];

const ids = (list: Site[]) => list.map((s) => s.id);

/**
 * Tiny evaluator for the where clauses `filtersToWhere` produces, so tests can
 * check that the map filter and the chart filter select the same sites.
 */
function evalWhere(where: string, site: Site): boolean {
  if (where === '1 = 1') return true;
  return where.split(' AND ').every((clause) => {
    if (clause === '1 = 0') return false;
    const inMatch = /^(\w+) IN \((.*)\)$/.exec(clause);
    if (inMatch) {
      const [, field = '', list = ''] = inMatch;
      const values = list.split(', ').map((v) => v.slice(1, -1));
      return values.includes(String(site[field as keyof Site]));
    }
    const cmp = /^(\w+) (>=|<=) ([\d.]+)$/.exec(clause);
    if (!cmp) throw new Error(`Unexpected clause: ${clause}`);
    const [, field = '', op, num = '0'] = cmp;
    const value = Number(site[field as keyof Site]);
    return op === '>=' ? value >= Number(num) : value <= Number(num);
  });
}

describe('matchesFilters / filterSites', () => {
  it('keeps everything with default filters', () => {
    expect(ids(filterSites(sites, DEFAULT_FILTERS))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('applies score range inclusively', () => {
    const f: Filters = { ...DEFAULT_FILTERS, scoreMin: 50, scoreMax: 65 };
    expect(ids(filterSites(sites, f))).toEqual(['b', 'd']);
  });

  it('applies minimum converted area', () => {
    expect(ids(filterSites(sites, { ...DEFAULT_FILTERS, minDegradedHa: 45 }))).toEqual(['a', 'd']);
  });

  it('applies protection and land type selections', () => {
    const f: Filters = {
      ...DEFAULT_FILTERS,
      protection: ['unprotected', 'gap3'],
      degradedTypes: ['barren'],
    };
    expect(ids(filterSites(sites, f))).toEqual(['d']);
  });

  it('matches nothing when a checkbox group is empty', () => {
    expect(matchesFilters(makeSite(), { ...DEFAULT_FILTERS, protection: [] })).toBe(false);
  });
});

describe('filtersToWhere', () => {
  it('is a no-op clause for default filters', () => {
    expect(filtersToWhere(DEFAULT_FILTERS)).toBe('1 = 1');
  });

  it('only includes filters that narrow the data', () => {
    const f: Filters = {
      ...DEFAULT_FILTERS,
      scoreMin: 40,
      minDegradedHa: 10,
      protection: ['gap12', 'gap3'],
    };
    expect(filtersToWhere(f)).toBe(
      "score >= 40 AND degraded_ha >= 10 AND protection IN ('gap12', 'gap3')",
    );
  });

  it('returns an always-false clause for an empty selection', () => {
    expect(filtersToWhere({ ...DEFAULT_FILTERS, degradedTypes: [] })).toBe('1 = 0');
  });

  it.each<[string, Filters]>([
    ['defaults', DEFAULT_FILTERS],
    ['score range', { ...DEFAULT_FILTERS, scoreMin: 25, scoreMax: 70 }],
    ['size', { ...DEFAULT_FILTERS, minDegradedHa: 30 }],
    ['protection', { ...DEFAULT_FILTERS, protection: ['gap4', 'unprotected'] }],
    ['land type', { ...DEFAULT_FILTERS, degradedTypes: ['pasture', 'cultivated'] }],
    ['empty', { ...DEFAULT_FILTERS, protection: [] }],
  ])('selects the same sites as matchesFilters (%s)', (_name, f) => {
    const viaWhere = sites.filter((s) => evalWhere(filtersToWhere(f), s));
    expect(ids(viaWhere)).toEqual(ids(filterSites(sites, f)));
  });
});

describe('activeFilterCount and toggleValue', () => {
  it('counts changed filter groups', () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(
      activeFilterCount({ ...DEFAULT_FILTERS, scoreMin: 10, scoreMax: 90, protection: ['gap12'] }),
    ).toBe(2);
  });

  it('toggles values and keeps canonical order', () => {
    const all = ['a', 'b', 'c'] as const;
    expect(toggleValue(['c', 'a'], 'b', all)).toEqual(['a', 'b', 'c']);
    expect(toggleValue(['a', 'b'], 'a', all)).toEqual(['b']);
  });
});
