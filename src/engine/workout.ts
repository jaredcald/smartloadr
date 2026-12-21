import { classify, primes } from './exercises';
import { DEFAULT_PREFS, type Ladder, type SessionInput, type WarmupPrefs, planSession } from './ladder';
import type { Equipment } from './plates';

export interface ExercisePlan extends Ladder {
  /** The earlier exercise that warmed this one up, when its warm-up was shortened. */
  primedBy?: string;
}

/** The earlier exercise in the session that warms up exercise `i`, if any (the nearest one). */
export function primedBy(inputs: SessionInput[], i: number): string | undefined {
  const later = classify(inputs[i].lift, inputs[i].sport).family;
  for (let j = i - 1; j >= 0; j--) {
    if (primes(classify(inputs[j].lift, inputs[j].sport).family, later)) return inputs[j].lift;
  }
  return undefined;
}

/**
 * Plans a whole session of exercises in order. The first exercise gets its
 * full warm-up. A later exercise that an earlier one already warmed up gets a
 * shorter warm-up, as with a clean & jerk after a snatch or a deadlift after
 * a squat.
 */
export function planWorkout(inputs: SessionInput[], eq: Equipment, prefs: WarmupPrefs = DEFAULT_PREFS): ExercisePlan[] {
  return inputs.map((input, i) => {
    const by = primedBy(inputs, i);
    const ladder = planSession(by ? { ...input, primed: true } : input, eq, prefs);
    return by ? { ...ladder, primedBy: by } : ladder;
  });
}
