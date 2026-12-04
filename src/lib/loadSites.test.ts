import { describe, expect, it } from 'vitest';
import { parseSites } from './loadSites';
import { makeSite } from './testSite';

describe('parseSites', () => {
  it('returns feature properties', () => {
    const site = makeSite();
    const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: site }] };
    expect(parseSites(fc)).toEqual([site]);
  });

  it('rejects non-collections and bad features', () => {
    expect(() => parseSites({})).toThrow(/FeatureCollection/);
    const bad = { features: [{ properties: { ...makeSite(), protection: 'gap9' } }] };
    expect(() => parseSites(bad)).toThrow(/index 0/);
  });
});
