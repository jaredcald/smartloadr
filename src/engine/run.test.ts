import { describe, expect, it } from 'vitest';
import { OLYMPIC_LIFTER, POWERLIFTER } from '../testing/lifters';
import type { SessionInput } from './ladder';
import {
  DEFAULT_REST,
  adjustRest,
  currentIndex,
  finish,
  isComplete,
  mark,
  newMaxes,
  resolveMiss,
  restLeft,
  skipCurrent,
  startRun,
  summarize,
  undo,
} from './run';
import { toKg } from './units';

const eqKg = OLYMPIC_LIFTER.settings.equipment;
const eqLb = POWERLIFTER.settings.equipment;
const squat: SessionInput = {
  sport: 'pl',
  lift: 'Squat',
  targetKg: toKg(295, 'lb'),
  planUnit: 'lb',
  reps: 5,
  sets: 3,
  maxAttempt: false,
  maxKg: toKg(365, 'lb'),
};
const snatchMax: SessionInput = {
  sport: 'oly',
  lift: 'Snatch',
  targetKg: 102,
  planUnit: 'kg',
  reps: 1,
  sets: 1,
  maxAttempt: true,
  maxKg: 100,
};
/** Marks done until the first attempt is current. */
function toFirstAttempt(run: ReturnType<typeof startRun>, now = 0) {
  let r = run;
  while (r.sets[currentIndex(r)].step.kind !== 'attempt') r = mark(r, 'done', (now += 1000));
  return r;
}

describe('gym run', () => {
  it('splits a working step of 3 sets into 3 sets to tick off', () => {
    const run = startRun([squat], eqLb, 0);
    const work = run.sets.filter((s) => s.step.kind === 'working');
    expect(work.map((s) => [s.setNo, s.setsTotal])).toEqual([[1, 3], [2, 3], [3, 3]]);
    // Repeating the same load needs no plate change.
    expect(work[1].step.change).toEqual({ removed: [], added: [] });
  });

  it('marks sets in order and starts the suggested rest', () => {
    let run = startRun([squat], eqLb, 0);
    expect(currentIndex(run)).toBe(0);
    run = mark(run, 'done', 1000);
    expect(currentIndex(run)).toBe(1);
    expect(run.rest).toEqual({ from: 1000, seconds: DEFAULT_REST.light });
    expect(restLeft(run, 31_000)).toBe(30);
    expect(restLeft(run, 120_000)).toBe(0);
  });

  it('keeps the right time after a reload: rest counts from when the set was marked', () => {
    let run = mark(startRun([squat], eqLb, 0), 'done', 1000);
    run = JSON.parse(JSON.stringify(run));
    expect(restLeft(run, 11_000)).toBe(50);
  });

  it('adjusts rest by 30 s but never below what has passed', () => {
    let run = mark(startRun([squat], eqLb, 0), 'done', 0);
    run = adjustRest(run, 30, 10_000);
    expect(run.rest!.seconds).toBe(90);
    run = adjustRest(run, -300, 10_000);
    expect(run.rest!.seconds).toBe(10);
  });

  it('suggests longer rest for working sets and attempts', () => {
    let run = startRun([squat], eqLb, 0);
    while (run.sets[currentIndex(run)].step.kind !== 'working') run = mark(run, 'done', 0);
    expect(mark(run, 'done', 0).rest!.seconds).toBe(DEFAULT_REST.work);
    const max = toFirstAttempt(startRun([snatchMax], eqKg, 0));
    expect(mark(max, 'done', 0).rest!.seconds).toBe(DEFAULT_REST.attempt);
  });

  it('has no rest after the last set', () => {
    let run = startRun([squat], eqLb, 0);
    while (!isComplete(run)) run = mark(run, 'done', 0);
    expect(run.rest).toBeNull();
  });

  it('skips without rest and undoes the last mark', () => {
    let run = startRun([squat], eqLb, 0);
    run = mark(run, 'done', 1000);
    run = skipCurrent(run, 2000);
    expect(run.sets[1].status).toBe('skipped');
    expect(run.rest).toBeNull();
    run = undo(run);
    expect(run.sets[1].status).toBe('todo');
    expect(run.sets[0].status).toBe('done');
  });
});

describe('missed attempts', () => {
  it('asks what to do, and never goes up on its own', () => {
    const run = mark(toFirstAttempt(startRun([snatchMax], eqKg, 0)), 'missed', 50_000);
    expect(run.pendingMiss).not.toBeNull();
    const opener = run.sets.find((s) => s.id === run.pendingMiss)!;
    expect(opener.step.label).toBe('Opener');

    const repeat = resolveMiss(run, 'repeat');
    const retry = repeat.sets[currentIndex(repeat)];
    expect(retry.step.label).toBe('Opener Retry');
    expect(retry.step.targetKg).toBe(opener.step.targetKg);

    const lower = resolveMiss(run, 'lower');
    expect(lower.sets[currentIndex(lower)].step.targetKg).toBe(opener.step.targetKg - 1);

    const keep = resolveMiss(run, 'keep');
    expect(keep.sets[currentIndex(keep)].step.label).toBe('2nd Attempt');

    const end = resolveMiss(run, 'end');
    expect(isComplete(end)).toBe(true);
  });

  it('undoing the miss removes the retry it added', () => {
    const run = resolveMiss(mark(toFirstAttempt(startRun([snatchMax], eqKg, 0)), 'missed', 50_000), 'repeat');
    const back = undo(run);
    expect(back.sets.filter((s) => s.step.label.includes('Retry'))).toHaveLength(0);
    expect(back.sets[currentIndex(back)].step.label).toBe('Opener');
  });
});

describe('summary', () => {
  it('reports working sets and offers a new max only for a made attempt above it', () => {
    let run = toFirstAttempt(startRun([snatchMax], eqKg, 0));
    run = mark(run, 'done', 1); // opener 93
    run = mark(run, 'done', 2); // 2nd 97
    run = mark(run, 'done', 3); // 3rd 102
    run = finish(run, 4);
    const [s] = summarize(run);
    expect(s.tops.map((t) => t.status)).toEqual(['done', 'done', 'done']);
    // The bar held 102.2 kg (spring clips); the max is the 102 kg attempt as called.
    expect(s.bestKg).toBe(102);
    const profile = { maxes: { Snatch: { weight: 100, unit: 'kg' as const } } };
    expect(newMaxes(run, profile)).toEqual([{ lift: 'Snatch', kg: s.bestKg, unit: 'kg', previousKg: 100 }]);
    expect(newMaxes(run, { maxes: { Snatch: { weight: 110, unit: 'kg' as const } } })).toEqual([]);
  });

  it('marks anything not done as skipped when finished early', () => {
    const run = finish(mark(startRun([squat], eqLb, 0), 'done', 1), 2);
    expect(run.sets.slice(1).every((s) => s.status === 'skipped')).toBe(true);
  });
});
