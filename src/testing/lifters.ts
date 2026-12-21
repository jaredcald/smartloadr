/**
 * Test lifters: an average intermediate powerlifter and an average club-level
 * Olympic lifter, with the gym, profile and training days each would use.
 *
 * The numbers are illustrative of a typical recreational lifter a few years
 * in, not real people and not norms. They're used by the automated tests
 * (lifters.test.ts) and can be loaded into the app in development with
 * ?lifter=powerlifter or ?lifter=olympic (see loadLifter.ts).
 */
import { defaultCollars } from '../engine/collars';
import { plateSet } from '../engine/defaults';
import type { SessionInput, Sport } from '../engine/ladder';
import { type Profile, maxKgFor } from '../engine/maxes';
import { type Unit, toKg } from '../engine/units';
import type { Settings } from '../storage';

/* ---------- Schema ---------- */

/** One working set group as a coach would write it: a weight, or % of the lift's max. */
export type TestSet = { sets: number; reps: number } & ({ weight: number } | { percent: number });

/** What every generated ladder for a session must satisfy (on top of full validation). */
export interface TestExpect {
  /** Whether the ladder starts with empty-bar technique work. */
  emptyBar: boolean;
  /** Allowed number of loaded warm-ups, inclusive. */
  warmups: [min: number, max: number];
  /** Exact totals of the working sets or attempts, in the session unit. */
  tops: number[];
}

export interface TestSession {
  name: string;
  lift: string;
  /** Working sets; leave out for a max attempt day. */
  work?: TestSet[];
  /** Max attempt day: the 3rd-attempt goal, in the session unit. */
  maxGoal?: number;
  expect: TestExpect;
}

export interface TestLifter {
  id: 'powerlifter' | 'olympic';
  label: string;
  /** Saved Setup: discipline, bar, plates, collars. */
  settings: Settings;
  /** Saved Lifter Profile: about and maxes from the last 12 months. */
  profile: Profile;
  /** Weights in sessions are in this unit (the plates' unit). */
  unit: Unit;
  sessions: TestSession[];
}

/* ---------- Lifters ---------- */

export const POWERLIFTER: TestLifter = {
  id: 'powerlifter',
  label: 'Average powerlifter',
  unit: 'lb',
  settings: {
    sport: 'pl',
    equipment: {
      barWeight: 45,
      barUnit: 'lb',
      collars: defaultCollars('none'),
      plates: plateSet(['45lb', '35lb', '25lb', '10lb', '5lb', '2.5lb']),
    },
  },
  profile: {
    about: { name: 'Test Powerlifter', age: 29, bodyweight: 185, unit: 'lb' },
    maxes: {
      Squat: { weight: 365, unit: 'lb' },
      'Bench Press': { weight: 245, unit: 'lb' },
      Deadlift: { weight: 455, unit: 'lb' },
    },
  },
  sessions: [
    {
      name: 'Squat volume, 3 × 5',
      lift: 'Squat',
      work: [{ sets: 3, reps: 5, weight: 295 }],
      expect: { emptyBar: true, warmups: [3, 5], tops: [295] },
    },
    {
      name: 'Bench heavy triples by % (80%)',
      lift: 'Bench Press',
      work: [{ sets: 5, reps: 3, percent: 80 }],
      // 80% of 245 is 196; the closest the plates make (lower when tied) is 195.
      expect: { emptyBar: true, warmups: [3, 5], tops: [195] },
    },
    {
      name: 'Deadlift top set then back-off',
      lift: 'Deadlift',
      work: [
        { sets: 1, reps: 3, weight: 405 },
        { sets: 2, reps: 5, weight: 365 },
      ],
      expect: { emptyBar: false, warmups: [4, 6], tops: [405, 365] },
    },
    {
      name: 'Squat max day, goal 375',
      lift: 'Squat',
      maxGoal: 375,
      // Opener 90% and 2nd 96% of 365, rounded down to 5 lb; 3rd is the goal.
      expect: { emptyBar: true, warmups: [5, 6], tops: [325, 350, 375] },
    },
    {
      name: 'Light technique day, 2 × 8',
      lift: 'Bench Press',
      work: [{ sets: 2, reps: 8, weight: 135 }],
      expect: { emptyBar: true, warmups: [1, 3], tops: [135] },
    },
  ],
};

export const OLYMPIC_LIFTER: TestLifter = {
  id: 'olympic',
  label: 'Average Olympic lifter',
  unit: 'kg',
  settings: {
    sport: 'oly',
    equipment: {
      barWeight: 20,
      barUnit: 'kg',
      collars: defaultCollars('spring'),
      plates: plateSet(['25kg', '20kg', '15kg', '10kg', '5kg', '2.5kg', '2kg', '1.5kg', '1.25kg', '1kg', '0.5kg']),
    },
  },
  profile: {
    about: { name: 'Test Olympic Lifter', age: 26, bodyweight: 81, unit: 'kg' },
    maxes: {
      Snatch: { weight: 100, unit: 'kg' },
      'Clean & Jerk': { weight: 125, unit: 'kg' },
      Clean: { weight: 130, unit: 'kg' },
      Jerk: { weight: 128, unit: 'kg' },
      'Front Squat': { weight: 150, unit: 'kg' },
      'Back Squat': { weight: 175, unit: 'kg' },
      // Reference max for pulls: programmed above 100% is normal.
      'Clean Pull': { weight: 130, unit: 'kg' },
    },
  },
  sessions: [
    {
      name: 'Snatch singles at 85%',
      lift: 'Snatch',
      work: [{ sets: 5, reps: 1, percent: 85 }],
      // Spring clips add 0.2 kg; plates move in 1 kg steps, so 85.2 is the closest.
      expect: { emptyBar: true, warmups: [4, 6], tops: [85.2] },
    },
    {
      name: 'Clean & Jerk wave, 2 × 1 @ 80% then 2 × 1 @ 85%',
      lift: 'Clean & Jerk',
      work: [
        { sets: 2, reps: 1, percent: 80 },
        { sets: 2, reps: 1, percent: 85 },
      ],
      // 100 and 106.25 kg asked for; spring clips (0.2 kg) leave the plates 0.05 kg off at best.
      expect: { emptyBar: true, warmups: [3, 5], tops: [100.2, 106.2] },
    },
    {
      name: 'Back squat 5 × 3',
      lift: 'Back Squat',
      work: [{ sets: 5, reps: 3, weight: 140 }],
      expect: { emptyBar: true, warmups: [3, 5], tops: [140.2] },
    },
    {
      name: 'Clean pulls at 110%',
      lift: 'Clean Pull',
      work: [{ sets: 3, reps: 3, percent: 110 }],
      expect: { emptyBar: false, warmups: [4, 8], tops: [143.2] },
    },
    {
      name: 'Snatch max day, goal 102',
      lift: 'Snatch',
      maxGoal: 102,
      // Opener 93% and 2nd 97% of 100, rounded down to 1 kg; 3rd is the goal. Each +0.2 kg of spring clips.
      expect: { emptyBar: true, warmups: [5, 6], tops: [93.2, 97.2, 102.2] },
    },
  ],
};

export const TEST_LIFTERS: TestLifter[] = [POWERLIFTER, OLYMPIC_LIFTER];

/* ---------- Turning a test session into app input ---------- */

/** The SessionInput the New Session screen would send for this test session. */
export function toSessionInput(lifter: TestLifter, s: TestSession): SessionInput {
  const unit = lifter.unit;
  const maxKg = maxKgFor(lifter.profile, s.lift);
  const sport: Sport = lifter.settings.sport;
  const kgOf = (w: TestSet) => {
    if ('weight' in w) return toKg(w.weight, unit);
    if (maxKg === undefined) throw new Error(`${lifter.label}: no max saved for ${s.lift}`);
    return (maxKg * w.percent) / 100;
  };
  if (s.maxGoal !== undefined) {
    const goal = toKg(s.maxGoal, unit);
    return { sport, lift: s.lift, targetKg: goal, planUnit: unit, reps: 1, sets: 1, maxAttempt: true, maxKg };
  }
  const work = s.work!.map((w) => ({
    sets: w.sets,
    reps: w.reps,
    targetKg: kgOf(w),
    percent: 'percent' in w ? w.percent : undefined,
  }));
  return {
    sport,
    lift: s.lift,
    targetKg: work[0].targetKg,
    planUnit: unit,
    reps: work[0].reps,
    sets: work[0].sets,
    percent: work[0].percent,
    maxAttempt: false,
    work,
    maxKg,
  };
}
