import type { RepFamily } from './exercises';

/*
 * Warm-up profiles. Every number here is a configurable SmartLoadr default drawn
 * from common weightlifting and powerlifting coaching practice, not a prescription.
 */

export type WarmupStyle = 'efficient' | 'standard' | 'conservative';

/**
 * Warm-up percentages of the WORKING weight, from fewest steps to most. Which one
 * applies depends on intensity (working weight as % of the lift's 1RM), or on
 * working reps when no 1RM is saved.
 */
export const WARMUP_BANDS: ReadonlyArray<readonly number[]> = [
  [50, 75],
  [40, 65, 85],
  [40, 60, 75, 90],
  [40, 55, 70, 80, 90],
  [40, 55, 70, 80, 90, 95],
  [35, 50, 65, 75, 83, 90, 95, 97],
];

/** Band by intensity: below 50, 65, 75, 85, 95, then 95%+. */
export function bandForIntensity(intensity: number): number {
  if (intensity < 50) return 0;
  if (intensity < 65) return 1;
  if (intensity < 75) return 2;
  if (intensity < 85) return 3;
  if (intensity < 95) return 4;
  return 5;
}

/** Band by working reps, when no 1RM is available. */
export function bandForReps(reps: number): number {
  if (reps <= 2) return 4;
  if (reps <= 4) return 3;
  if (reps <= 6) return 2;
  if (reps <= 10) return 1;
  return 0;
}

export function getWarmupPercentages(intensity: number): number[] {
  return [...WARMUP_BANDS[bandForIntensity(intensity)]];
}

/** Efficient uses one band fewer, Conservative one band more. */
const STYLE_SHIFT: Record<WarmupStyle, number> = { efficient: -1, standard: 0, conservative: 1 };

export function warmupPercentages(opts: { intensity?: number; reps: number; style?: WarmupStyle }): number[] {
  const known = opts.intensity !== undefined && Number.isFinite(opts.intensity) && opts.intensity > 0;
  const band = known ? bandForIntensity(opts.intensity!) : bandForReps(opts.reps);
  const shifted = Math.min(WARMUP_BANDS.length - 1, Math.max(0, band + STYLE_SHIFT[opts.style ?? 'standard']));
  return [...WARMUP_BANDS[shifted]];
}

/**
 * Rows of [highest % of working weight, reps]. A step takes the reps from the
 * first row whose % is at or above its own.
 */
type RepTable = ReadonlyArray<readonly [number, number]>;

export const REP_TABLES: Record<RepFamily, { emptyBar: number | null; table: RepTable }> = {
  technical: { emptyBar: 5, table: [[40, 3], [55, 3], [70, 2], [80, 2], [Infinity, 1]] },
  cleanJerk: { emptyBar: 3, table: [[40, 3], [55, 2], [70, 2], [Infinity, 1]] },
  squat: { emptyBar: 8, table: [[40, 5], [55, 5], [70, 3], [80, 2], [Infinity, 1]] },
  bench: { emptyBar: 10, table: [[40, 8], [55, 5], [70, 3], [80, 2], [Infinity, 1]] },
  // Pulls start loaded at pulling height, never on an empty bar.
  deadlift: { emptyBar: null, table: [[40, 5], [55, 3], [70, 2], [Infinity, 1]] },
  pull: { emptyBar: null, table: [[55, 3], [75, 2], [Infinity, 1]] },
};

/** Reps for a warm-up at `pct` of the working weight. */
export function warmupReps(family: RepFamily, pct: number): number {
  return REP_TABLES[family].table.find(([upTo]) => pct <= upTo + 1e-9)![1];
}

export function emptyBarReps(family: RepFamily): number | null {
  return REP_TABLES[family].emptyBar;
}
