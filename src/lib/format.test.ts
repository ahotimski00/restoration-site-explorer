import { describe, expect, it } from 'vitest';
import { formatArea, formatPercent, formatScore, scoreClass } from './format';

describe('scoreClass', () => {
  it.each([
    [0, 'Very low'],
    [20, 'Very low'],
    [21, 'Low'],
    [40, 'Low'],
    [60.4, 'Moderate'],
    [60.6, 'High'],
    [80, 'High'],
    [81, 'Very high'],
    [100, 'Very high'],
  ])('puts %d in %s', (score, label) => {
    expect(scoreClass(score).label).toBe(label);
  });

  it('clamps out-of-range scores', () => {
    expect(scoreClass(-5).label).toBe('Very low');
    expect(scoreClass(140).label).toBe('Very high');
  });
});

describe('formatScore', () => {
  it('shows the rounded score, scale and class', () => {
    expect(formatScore(72.4)).toBe('72 / 100 (High)');
    expect(formatScore(0)).toBe('0 / 100 (Very low)');
    expect(formatScore(100)).toBe('100 / 100 (Very high)');
  });
});

describe('formatArea and formatPercent', () => {
  it('formats hectares with acres', () => {
    expect(formatArea(73.4)).toBe('73 ha (181 ac)');
  });

  it('rounds percents', () => {
    expect(formatPercent(45.6)).toBe('46%');
  });
});
