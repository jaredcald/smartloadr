import { describe, expect, it } from 'vitest';
import { OLYMPIC_LIFTER, POWERLIFTER } from '../testing/lifters';
import { primes } from './exercises';
import type { SessionInput } from './ladder';
import { toKg } from './units';
import { validateLadder } from './validation';
import { planWorkout, primedBy } from './workout';

const oly = (lift: string, pct: number, maxKg: number, reps = 1): SessionInput => ({
  sport: 'oly',
  lift,
  targetKg: (maxKg * pct) / 100,
  planUnit: 'kg',
  reps,
  sets: 3,
  maxAttempt: false,
  maxKg,
  percent: pct,
});
const pl = (lift: string, lb: number, maxLb: number, reps = 5): SessionInput => ({
  sport: 'pl',
  lift,
  targetKg: toKg(lb, 'lb'),
  planUnit: 'lb',
  reps,
  sets: 3,
  maxAttempt: false,
  maxKg: toKg(maxLb, 'lb'),
});
const warmups = (steps: { kind: string }[]) => steps.filter((s) => s.kind.startsWith('warmup')).length;

describe('which earlier lifts warm up a later one', () => {
  it('follows the body region the lifts work', () => {
    expect(primes('technical', 'cleanJerk')).toBe(true); // a snatch warms up the clean & jerk
    expect(primes('squat', 'deadlift')).toBe(true);
    expect(primes('technical', 'squat')).toBe(true); // a snatch warms up the back squat
    expect(primes('squat', 'technical')).toBe(false); // a snatch after a squat still needs its technique work
    expect(primes('squat', 'bench')).toBe(false);
    expect(primes('bench', 'bench')).toBe(true);
  });

  it('never shortens the first exercise', () => {
    const inputs = [oly('Snatch', 90, 100), oly('Clean & Jerk', 90, 125)];
    expect(primedBy(inputs, 0)).toBeUndefined();
    expect(primedBy(inputs, 1)).toBe('Snatch');
  });

  it('looks past an unrelated exercise in between', () => {
    const inputs = [pl('Squat', 295, 365), pl('Bench Press', 185, 245), pl('Deadlift', 405, 455, 3)];
    expect(primedBy(inputs, 1)).toBeUndefined();
    expect(primedBy(inputs, 2)).toBe('Squat');
  });
});

describe('Snatch 90% then Clean & Jerk 90%', () => {
  const eq = OLYMPIC_LIFTER.settings.equipment;
  const inputs = [oly('Snatch', 90, 100), oly('Clean & Jerk', 90, 125)];
  const [snatch, cj] = planWorkout(inputs, eq);
  const alone = planWorkout([inputs[1]], eq)[0];

  it('gives the snatch its full warm-up', () => {
    expect(snatch.primedBy).toBeUndefined();
    expect(snatch.steps[0].kind).toBe('bar');
  });

  it('gives the clean & jerk a shorter one, with no empty bar', () => {
    expect(cj.primedBy).toBe('Snatch');
    expect(cj.steps[0].kind).not.toBe('bar');
    expect(warmups(cj.steps)).toBeLessThan(warmups(alone.steps));
    expect(warmups(cj.steps)).toBeGreaterThanOrEqual(2);
    // Starts at half the work or more.
    expect(cj.steps[0].load.totalKg).toBeGreaterThanOrEqual(0.5 * inputs[1].targetKg - 2.5);
  });

  it('leaves the working sets exactly as prescribed and stays valid', () => {
    for (const [i, p] of [snatch, cj].entries()) {
      expect(validateLadder(p.steps, eq, [inputs[i].targetKg])).toEqual([]);
      expect(p.steps.at(-1)).toMatchObject({ kind: 'working', sets: 3, reps: 1 });
    }
  });
});

describe('other sessions', () => {
  it('shortens a deadlift after squats but not a bench in between', () => {
    const eq = POWERLIFTER.settings.equipment;
    const inputs = [pl('Squat', 295, 365), pl('Bench Press', 185, 245), pl('Deadlift', 405, 455, 3)];
    const [, bench, dead] = planWorkout(inputs, eq);
    const deadAlone = planWorkout([inputs[2]], eq)[0];
    expect(bench.primedBy).toBeUndefined();
    expect(bench.steps[0].kind).toBe('bar');
    expect(dead.primedBy).toBe('Squat');
    expect(warmups(dead.steps)).toBeLessThan(warmups(deadAlone.steps));
  });

  it('shortens a max-out after a related lift, keeping its top warm-up', () => {
    const eq = OLYMPIC_LIFTER.settings.equipment;
    const max: SessionInput = { ...oly('Clean & Jerk', 100, 125), targetKg: 127, maxAttempt: true };
    const [, cj] = planWorkout([oly('Snatch', 85, 100), max], eq);
    const alone = planWorkout([max], eq)[0];
    expect(cj.steps.filter((s) => s.kind === 'attempt')).toHaveLength(3);
    expect(warmups(cj.steps)).toBeLessThan(warmups(alone.steps));
    expect(cj.steps[0].kind).not.toBe('bar');
  });

  it('keeps a single exercise unchanged', () => {
    const eq = OLYMPIC_LIFTER.settings.equipment;
    const [only] = planWorkout([oly('Clean & Jerk', 90, 125)], eq);
    expect(only.primedBy).toBeUndefined();
    expect(only.steps[0].kind).toBe('bar');
  });
});
