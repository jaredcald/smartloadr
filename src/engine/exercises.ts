import type { Sport } from './ladder';

/** How a lift behaves under the bar, which decides its warm-up. */
export type ExerciseClass =
  | 'explosive-technical'
  | 'explosive-compound'
  | 'strength-compound'
  | 'pull'
  | 'press'
  | 'accessory';

/** Which warm-up rep table a lift uses. */
export type RepFamily = 'technical' | 'cleanJerk' | 'squat' | 'bench' | 'deadlift' | 'pull';

export interface Exercise {
  cls: ExerciseClass;
  family: RepFamily;
  /** Which attempt profile applies in max mode. */
  discipline: Sport;
  /** Whether warm-ups start with empty-bar technique work. Pulls start from the floor loaded. */
  emptyBar: boolean;
}

/**
 * Classifies a lift by name, so a typed-in "Hang Power Clean" or "Pause Squat"
 * warms up like its family. The lift decides, not the sport: an Olympic lifter's
 * back squat warms up like a squat, not a snatch. `sport` only fills in for lifts
 * that belong to both (squats, presses, anything unrecognised).
 */
export function classify(lift: string, sport: Sport): Exercise {
  const n = lift.toLowerCase();
  if (n.includes('deadlift') || n.includes('rdl')) {
    return { cls: 'strength-compound', family: 'deadlift', discipline: 'pl', emptyBar: false };
  }
  if (n.includes('pull')) return { cls: 'pull', family: 'pull', discipline: 'oly', emptyBar: false };
  if (n.includes('clean') && n.includes('jerk')) {
    return { cls: 'explosive-compound', family: 'cleanJerk', discipline: 'oly', emptyBar: true };
  }
  if (n.includes('snatch') || n.includes('clean') || n.includes('jerk')) {
    return { cls: 'explosive-technical', family: 'technical', discipline: 'oly', emptyBar: true };
  }
  if (n.includes('squat')) return { cls: 'strength-compound', family: 'squat', discipline: sport, emptyBar: true };
  if (n.includes('bench')) return { cls: 'press', family: 'bench', discipline: 'pl', emptyBar: true };
  if (n.includes('press')) return { cls: 'press', family: 'bench', discipline: sport, emptyBar: true };
  return { cls: 'accessory', family: 'squat', discipline: sport, emptyBar: true };
}

/**
 * The muscles a lift works. The Olympic lifts work the whole body, squats and
 * pulls work the legs and back, and presses work the upper body.
 */
export type Region = 'full' | 'lower' | 'upper';

export const REGION: Record<RepFamily, Region> = {
  technical: 'full',
  cleanJerk: 'full',
  squat: 'lower',
  deadlift: 'lower',
  pull: 'lower',
  bench: 'upper',
};

/**
 * Whether doing `earlier` first leaves the lifter warm enough for a shorter
 * warm-up on `later`. A snatch before a clean & jerk counts, and so does a
 * squat before a deadlift. A squat before a snatch doesn't, because the snatch
 * still needs its technique work. Neither does a squat before a bench press.
 */
export function primes(earlier: RepFamily, later: RepFamily): boolean {
  const e = REGION[earlier];
  const l = REGION[later];
  if (l === 'full') return e === 'full';
  if (l === 'lower') return e === 'lower' || e === 'full';
  return e === 'upper';
}
