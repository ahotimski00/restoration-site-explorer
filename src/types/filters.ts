import type { DegradedType, ProtectionStatus } from './site';

/** Everything the sidebar filters control. One object drives both the map and the charts. */
export interface Filters {
  scoreMin: number;
  scoreMax: number;
  /** Minimum converted (degraded) area in the hexagon, hectares. */
  minDegradedHa: number;
  protection: readonly ProtectionStatus[];
  degradedTypes: readonly DegradedType[];
}
