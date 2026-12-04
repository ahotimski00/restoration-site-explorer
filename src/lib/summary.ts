import type { DegradedType, Site } from '../types/site';

const DEGRADED_PHRASES: Record<DegradedType, string> = {
  cultivated: 'cultivated cropland',
  pasture: 'pasture and hay fields',
  barren: 'barren land',
  developed_open: 'developed open space such as lawns and parks',
};

function connectivitySentence(site: Site): string {
  const neighbors = Math.round(site.pct_neighbor_natural);
  if (neighbors >= 60) {
    return `The surrounding hexes are ${neighbors}% forest and wetland, so restored land would join a large block of existing habitat.`;
  }
  if (neighbors >= 35) {
    return `The surrounding hexes are ${neighbors}% forest and wetland, so restoration here could link separate patches of habitat.`;
  }
  const inside = Math.round(site.pct_forest + site.pct_wetland);
  return `Natural cover is limited nearby (${neighbors}% of neighboring land), so restoration would mainly grow the ${inside}% forest and wetland already inside this hex.`;
}

function protectionSentence(site: Site): string {
  const pct = Math.round(site.pct_protected);
  switch (site.protection) {
    case 'gap12':
      return `${pct}% of it is protected land, some of it managed for biodiversity, which can make restoration easier to secure.`;
    case 'gap3':
      return `${pct}% of it is protected for multiple uses (GAP 3), so restoration would need to fit alongside other management.`;
    case 'gap4':
      return `${pct}% of it is protected without a biodiversity mandate (GAP 4), such as a farmland easement, so habitat work may need a new agreement.`;
    case 'unprotected':
      return 'It has little or no formal protection, so restoration would depend on willing landowners or acquisition.';
  }
}

/** A short plain-English explanation of why a site scored the way it did. */
export function buildWhySummary(site: Site): string {
  const sentences = [
    `About ${Math.round(site.degraded_ha)} of this hexagon's ${Math.round(site.area_ha)} ha in ${site.county} County is converted land, mostly ${DEGRADED_PHRASES[site.dominant_degraded]}.`,
    connectivitySentence(site),
  ];
  if (site.pct_wetland >= 10) {
    sentences.push(
      `Wetlands cover ${Math.round(site.pct_wetland)}% of the hex, a sign of wet soils that favor wetland restoration.`,
    );
  }
  sentences.push(protectionSentence(site));
  return sentences.join(' ');
}
