import { type Unit, toKg } from './units';

/*
 * Smart Rounding: warm-ups land on practical numbers instead of exact
 * percentages (63 kg becomes 65 kg). Working sets and attempts never use this.
 */

export type Stage = 'early' | 'intermediate' | 'heavy';

/** Stage by % of the working weight: early below 70, heavy from 90. */
export function stageOf(pctOfWork: number): Stage {
  if (pctOfWork < 70) return 'early';
  if (pctOfWork < 90) return 'intermediate';
  return 'heavy';
}

/** Preferred jumps, in the session's unit. Not a promise the plates can make them. */
export const PREFERRED_INCREMENT: Record<Unit, Record<Stage, number>> = {
  kg: { early: 5, intermediate: 2.5, heavy: 1 },
  lb: { early: 10, intermediate: 5, heavy: 2.5 },
};

/** Preferred jump in kg, but never finer than the plates can load. */
export function incrementKg(stage: Stage, unit: Unit, smallestStepKg: number): number {
  return Math.max(toKg(PREFERRED_INCREMENT[unit][stage], unit), smallestStepKg);
}

/** How far a rounded warm-up may stray from its exact percentage, in kg (same mass in a lb session). */
export function toleranceKg(stage: Stage, rawKg: number): number {
  if (stage === 'early') return Math.min(2.5, 0.05 * rawKg);
  if (stage === 'intermediate') return Math.min(2.5, 0.03 * rawKg);
  return Math.min(1, 0.015 * rawKg);
}

export function roundTo(kg: number, stepKg: number): number {
  return Math.round(kg / stepKg) * stepKg;
}

/** Distance from `kg` to the nearest multiple of `stepKg`, in steps (0 to 0.5). */
export function offGrid(kg: number, stepKg: number): number {
  const r = kg / stepKg;
  return Math.abs(r - Math.round(r));
}
