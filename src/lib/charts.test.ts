import { describe, expect, it } from 'vitest';
import { landCoverTotals, scoreHistogram, totalDegradedHa } from './charts';
import { makeSite } from './testSite';

describe('scoreHistogram', () => {
  it('bins scores in tens with 100 in the last bin', () => {
    const bins = scoreHistogram([0, 9, 10, 55, 99, 100].map((score) => makeSite({ score })));
    expect(bins).toHaveLength(10);
    expect(bins.map((b) => b.count)).toEqual([2, 1, 0, 0, 0, 1, 0, 0, 0, 2]);
    expect(bins[9]?.label).toBe('90-100');
  });

  it('returns empty bins for no sites', () => {
    expect(scoreHistogram([]).every((b) => b.count === 0)).toBe(true);
  });
});

describe('landCoverTotals', () => {
  it('converts shares to hectares and sums across sites', () => {
    const sites = [
      makeSite({ area_ha: 100, pct_forest: 50 }),
      makeSite({ area_ha: 50, pct_forest: 20 }),
    ];
    const forest = landCoverTotals(sites).find((t) => t.group.key === 'pct_forest');
    expect(forest?.hectares).toBeCloseTo(60);
  });
});

describe('totalDegradedHa', () => {
  it('sums converted area', () => {
    expect(totalDegradedHa([makeSite({ degraded_ha: 10 }), makeSite({ degraded_ha: 5.5 })])).toBe(
      15.5,
    );
  });
});
