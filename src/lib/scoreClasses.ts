/** Score classes shared by the map renderer, the legend and text labels. */
export interface ScoreClass {
  /** Inclusive integer bounds; scores are whole numbers 0-100. */
  min: number;
  max: number;
  label: string;
  color: string;
}

// ColorBrewer YlGn, colorblind-safe sequential.
export const SCORE_CLASSES: readonly ScoreClass[] = [
  { min: 0, max: 20, label: 'Very low', color: '#ffffcc' },
  { min: 21, max: 40, label: 'Low', color: '#c2e699' },
  { min: 41, max: 60, label: 'Moderate', color: '#78c679' },
  { min: 61, max: 80, label: 'High', color: '#31a354' },
  { min: 81, max: 100, label: 'Very high', color: '#006837' },
];
