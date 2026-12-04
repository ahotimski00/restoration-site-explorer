import { SCORE_CLASSES, type ScoreClass } from './scoreClasses';

const HA_TO_ACRES = 2.47105;

function clampScore(score: number): number {
  return Math.round(Math.min(100, Math.max(0, score)));
}

/** The class a 0-100 score falls in (scores are rounded first). */
export function scoreClass(score: number): ScoreClass {
  const rounded = clampScore(score);
  const found = SCORE_CLASSES.find((c) => rounded >= c.min && rounded <= c.max);
  if (!found) throw new Error(`No score class for ${rounded}`);
  return found;
}

/** "72 / 100 (High)" */
export function formatScore(score: number): string {
  const rounded = clampScore(score);
  return `${rounded} / 100 (${scoreClass(rounded).label})`;
}

/** "46 ha (114 ac)" */
export function formatArea(hectares: number): string {
  return `${Math.round(hectares)} ha (${Math.round(hectares * HA_TO_ACRES)} ac)`;
}

export function formatPercent(pct: number): string {
  return `${Math.round(pct)}%`;
}
