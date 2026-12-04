import { describe, expect, it } from 'vitest';
import { buildWhySummary } from './summary';
import { makeSite } from './testSite';

describe('buildWhySummary', () => {
  it('describes converted land, connectivity, wetlands and protection', () => {
    const text = buildWhySummary(makeSite());
    expect(text).toContain("About 34 of this hexagon's 73 ha in Burlington County");
    expect(text).toContain('mostly cultivated cropland');
    expect(text).toContain('join a large block of existing habitat');
    expect(text).toContain('Wetlands cover 12%');
    expect(text).toContain('little or no formal protection');
  });

  it('uses the inside-hex wording when neighbors have little natural cover', () => {
    const text = buildWhySummary(
      makeSite({ pct_neighbor_natural: 20, pct_forest: 15, pct_wetland: 5 }),
    );
    expect(text).toContain('mainly grow the 20% forest and wetland already inside');
  });

  it('skips the wetland sentence below 10% wetland', () => {
    expect(buildWhySummary(makeSite({ pct_wetland: 4 }))).not.toContain('Wetlands cover');
  });

  it('explains GAP 4 protection', () => {
    const text = buildWhySummary(makeSite({ protection: 'gap4', pct_protected: 80 }));
    expect(text).toContain('80% of it is protected without a biodiversity mandate');
  });
});
