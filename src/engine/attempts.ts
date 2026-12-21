import type { Sport } from './ladder';
import { type Unit, toKg } from './units';

/*
 * Max attempt mode. Warm-ups and the first two attempts come from the lifter's
 * CURRENT verified max for this exact lift, never from the goal. The 3rd
 * attempt is the goal the lifter picked. All numbers are configurable defaults.
 */

export interface AttemptProfile {
  opener: number;
  second: number;
  /** [% of current max, reps] before the opener. */
  warmups: ReadonlyArray<readonly [number, number]>;
}

export const ATTEMPT_PROFILES: Record<Sport, AttemptProfile> = {
  oly: {
    opener: 0.93,
    second: 0.97,
    warmups: [[35, 3], [50, 3], [65, 2], [75, 2], [82, 1], [88, 1]],
  },
  pl: {
    opener: 0.9,
    second: 0.96,
    warmups: [[30, 5], [45, 5], [60, 3], [70, 2], [80, 1], [85, 1]],
  },
};

export const ATTEMPT_LABELS = ['Opener', '2nd Attempt', '3rd Attempt'] as const;

/** Attempt jumps: 1 kg (Olympic), 2.5 kg (powerlifting), 5 lb. */
export function attemptStepKg(discipline: Sport, unit: Unit): number {
  if (unit === 'lb') return toKg(5, 'lb');
  return discipline === 'oly' ? 1 : 2.5;
}

/** Rounded DOWN: an opener should be a weight already made, never a stretch. */
const floorTo = (kg: number, step: number) => Math.floor(kg / step + 1e-9) * step;

export interface AttemptPlan {
  attempts: [number, number, number];
  /** Set when the goal was too low for the usual attempts and they were rebuilt. */
  note?: string;
}

/**
 * Opener and 2nd from the current max, 3rd is the goal. A goal at or below the
 * usual 2nd attempt would make a backwards progression, so the attempts are
 * rebuilt below the goal instead, and a note says so for the lifter to confirm.
 */
export function planAttempts(currentMaxKg: number, goalKg: number, discipline: Sport, unit: Unit): AttemptPlan {
  const p = ATTEMPT_PROFILES[discipline];
  const step = attemptStepKg(discipline, unit);
  const opener = floorTo(currentMaxKg * p.opener, step);
  const second = floorTo(currentMaxKg * p.second, step);
  if (goalKg > second + 1e-6 && second > opener + 1e-6) return { attempts: [opener, second, goalKg] };

  let s2 = Math.min(floorTo(goalKg * p.second, step), goalKg - step);
  let s1 = Math.min(floorTo(goalKg * p.opener, step), s2 - step);
  if (s2 >= goalKg) s2 = goalKg - step;
  if (s1 >= s2) s1 = s2 - step;
  return {
    attempts: [s1, s2, goalKg],
    note:
      'Your goal is at or below the usual 2nd attempt, so the opener and 2nd were set from your goal. ' +
      'Check them before you start.',
  };
}

/* After a missed attempt: nothing goes up on its own, and every option waits for the lifter. */

export type MissChoice = 'repeat' | 'reduce' | 'edit' | 'end';
export const MISS_OPTIONS: readonly MissChoice[] = ['repeat', 'reduce', 'edit', 'end'];

export interface NextAttempt {
  kg: number;
  /** Always true: the lifter must confirm before the next attempt is set. */
  needsConfirmation: true;
}

/**
 * The next attempt after a miss. Repeat keeps the weight, Reduce drops one
 * step, Edit takes the lifter's own number, End stops (null). Never heavier
 * than the miss unless the lifter typed that weight themselves.
 */
export function nextAfterMiss(
  missedKg: number,
  choice: MissChoice,
  opts: { stepKg: number; editedKg?: number },
): NextAttempt | null {
  switch (choice) {
    case 'end':
      return null;
    case 'repeat':
      return { kg: missedKg, needsConfirmation: true };
    case 'reduce':
      return { kg: missedKg - opts.stepKg, needsConfirmation: true };
    case 'edit':
      return { kg: opts.editedKg ?? missedKg, needsConfirmation: true };
  }
}
