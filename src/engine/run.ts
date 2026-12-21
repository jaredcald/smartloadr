/*
 * A workout in the gym: every set of every exercise, one at a time, with the
 * rest timer. Pure functions on plain data, so each tap can be saved at once
 * and the run picked up again after a reload.
 */
import { attemptStepKg } from './attempts';
import { classify } from './exercises';
import type { SessionInput, Step } from './ladder';
import { type Profile, maxKgFor } from './maxes';
import { bestConfig } from './plateSolver';
import { plateChange } from './plateTransitions';
import type { Equipment } from './plates';
import { type Unit, noticeableDiff } from './units';
import { type ExercisePlan, planWorkout } from './workout';

export type SetStatus = 'todo' | 'done' | 'missed' | 'skipped';

export interface RunSet {
  id: number;
  /** Index into Run.exercises. */
  ex: number;
  step: Step;
  /** 1-based set number within its step, e.g. set 2 of 3. */
  setNo: number;
  setsTotal: number;
  status: SetStatus;
  /** When it was marked (ms since epoch). */
  at?: number;
  /** A retry added after this set was missed. Undoing the miss removes it. */
  insertedBy?: number;
}

export interface RunExercise {
  lift: string;
  unit: Unit;
  maxOut: boolean;
  primedBy?: string;
  note?: string;
  input: SessionInput;
}

export interface Rest {
  /** When the rest started: the moment the set was marked. */
  from: number;
  seconds: number;
}

export interface Run {
  id: string;
  startedAt: number;
  finishedAt?: number;
  /** The equipment it was planned with, for retries and the bar picture. */
  equipment: Equipment;
  exercises: RunExercise[];
  sets: RunSet[];
  rest: Rest | null;
  /** A missed attempt waiting for Repeat / Lower / Keep Plan / End. */
  pendingMiss: number | null;
}

/** Suggested rest after each kind of set, in seconds. Editable in Setup. */
export interface RestTimes {
  light: number;
  heavy: number;
  work: number;
  /** Working sets of 1 to 3 reps. */
  heavyWork: number;
  attempt: number;
}

export const DEFAULT_REST: RestTimes = { light: 60, heavy: 120, work: 180, heavyWork: 240, attempt: 300 };

export function restFor(step: Step, times: RestTimes): number {
  switch (step.kind) {
    case 'bar':
    case 'warmup-light':
      return times.light;
    case 'warmup-heavy':
      return times.heavy;
    case 'working':
      return step.reps <= 3 ? times.heavyWork : times.work;
    case 'attempt':
      return times.attempt;
  }
}

/** Plate changes from the previous set of the same exercise (the first set starts from an empty bar). */
function rechain(sets: RunSet[]): RunSet[] {
  return sets.map((s, i) => {
    const prev = i > 0 && sets[i - 1].ex === s.ex ? sets[i - 1].step.load.perSide : [];
    return { ...s, step: { ...s.step, change: plateChange(prev, s.step.load.perSide) } };
  });
}

/** Turns planned ladders into a run: a step of 3 sets becomes three sets to tick off. */
export function startRun(inputs: SessionInput[], eq: Equipment, now: number, plans?: ExercisePlan[]): Run {
  const planned = plans ?? planWorkout(inputs, eq);
  let id = 0;
  const sets: RunSet[] = [];
  planned.forEach((plan, ex) => {
    for (const step of plan.steps) {
      for (let n = 1; n <= step.sets; n++) {
        sets.push({ id: id++, ex, step: { ...step, sets: 1 }, setNo: n, setsTotal: step.sets, status: 'todo' });
      }
    }
  });
  return {
    id: `run-${now}`,
    startedAt: now,
    equipment: eq,
    exercises: inputs.map((input, i) => ({
      lift: input.lift,
      unit: input.planUnit,
      maxOut: input.maxAttempt,
      ...(planned[i].primedBy ? { primedBy: planned[i].primedBy } : {}),
      ...(planned[i].note ? { note: planned[i].note } : {}),
      input,
    })),
    sets: rechain(sets),
    rest: null,
    pendingMiss: null,
  };
}

/** Index of the set to do now, or -1 when every set is marked. */
export function currentIndex(run: Run): number {
  return run.sets.findIndex((s) => s.status === 'todo');
}

export const isComplete = (run: Run) => currentIndex(run) === -1;

const withSet = (run: Run, i: number, patch: Partial<RunSet>): RunSet[] =>
  run.sets.map((s, j) => (j === i ? { ...s, ...patch } : s));

/** Marks the current set done or missed and starts the suggested rest. */
export function mark(run: Run, result: 'done' | 'missed', now: number, times: RestTimes = DEFAULT_REST): Run {
  const i = currentIndex(run);
  if (i === -1) return run;
  const set = run.sets[i];
  const sets = withSet(run, i, { status: result, at: now });
  const more = sets.some((s) => s.status === 'todo');
  return {
    ...run,
    sets,
    rest: more ? { from: now, seconds: restFor(set.step, times) } : null,
    pendingMiss: result === 'missed' && set.step.kind === 'attempt' ? set.id : null,
  };
}

/** Skips the current set: no rest follows. */
export function skipCurrent(run: Run, now: number): Run {
  const i = currentIndex(run);
  if (i === -1) return run;
  return { ...run, sets: withSet(run, i, { status: 'skipped', at: now }), rest: null, pendingMiss: null };
}

/** Puts the most recently marked set back to do, removing any retry it caused. */
export function undo(run: Run): Run {
  let last = -1;
  run.sets.forEach((s, i) => {
    if (s.status !== 'todo' && (last === -1 || (s.at ?? 0) >= (run.sets[last].at ?? 0))) last = i;
  });
  if (last === -1) return run;
  const id = run.sets[last].id;
  const sets = run.sets
    .map((s, i) => (i === last ? { ...s, status: 'todo' as const, at: undefined } : s))
    .filter((s) => !(s.insertedBy === id && s.status === 'todo'));
  return { ...run, sets: rechain(sets), rest: null, pendingMiss: null, finishedAt: undefined };
}

export type MissResolution = 'repeat' | 'lower' | 'keep' | 'end';

/** The weight a retry would be: the same, or one meet-style jump lower. */
export function retryKg(run: Run, setId: number, how: 'repeat' | 'lower'): number {
  const set = run.sets.find((s) => s.id === setId)!;
  const ex = run.exercises[set.ex];
  const step = attemptStepKg(classify(ex.lift, ex.input.sport).discipline, ex.unit);
  return how === 'repeat' ? set.step.targetKg : set.step.targetKg - step;
}

/**
 * After a missed attempt the lifter decides what happens. The weight never goes
 * up on its own. Repeat or Lower adds a retry next. Keep Plan goes on to the
 * next attempt. End skips the rest of this exercise.
 */
export function resolveMiss(run: Run, how: MissResolution): Run {
  if (run.pendingMiss === null) return run;
  const at = run.sets.findIndex((s) => s.id === run.pendingMiss);
  const missed = run.sets[at];
  let sets = run.sets;
  if (how === 'repeat' || how === 'lower') {
    const kg = retryKg(run, missed.id, how);
    const cfg = bestConfig(kg, run.equipment, missed.step.load.perSide);
    const retry: RunSet = {
      id: Math.max(...sets.map((s) => s.id)) + 1,
      ex: missed.ex,
      step: {
        ...missed.step,
        label: missed.step.label.endsWith('Retry') ? missed.step.label : `${missed.step.label} Retry`,
        targetKg: kg,
        load: { perSide: cfg.plates, totalKg: cfg.totalKg },
      },
      setNo: 1,
      setsTotal: 1,
      status: 'todo',
      insertedBy: missed.id,
    };
    sets = [...sets.slice(0, at + 1), retry, ...sets.slice(at + 1)];
  } else if (how === 'end') {
    sets = sets.map((s) => (s.ex === missed.ex && s.status === 'todo' ? { ...s, status: 'skipped' } : s));
  }
  sets = rechain(sets);
  const more = sets.some((s) => s.status === 'todo');
  return { ...run, sets, pendingMiss: null, rest: more ? run.rest : null };
}

/** Seconds of rest left (0 when not resting or the time is up). */
export function restLeft(run: Run, now: number): number {
  if (!run.rest) return 0;
  return Math.max(0, Math.ceil((run.rest.from + run.rest.seconds * 1000 - now) / 1000));
}

export function adjustRest(run: Run, deltaSeconds: number, now: number): Run {
  if (!run.rest) return run;
  const elapsed = Math.floor((now - run.rest.from) / 1000);
  return { ...run, rest: { ...run.rest, seconds: Math.max(elapsed, run.rest.seconds + deltaSeconds) } };
}

export const endRest = (run: Run): Run => ({ ...run, rest: null });

export function finish(run: Run, now: number): Run {
  return {
    ...run,
    finishedAt: now,
    rest: null,
    pendingMiss: null,
    sets: run.sets.map((s) => (s.status === 'todo' ? { ...s, status: 'skipped' } : s)),
  };
}

/* ---------- Summary ---------- */

export interface ExerciseSummary {
  lift: string;
  unit: Unit;
  maxOut: boolean;
  /** Working sets or attempts, in order. */
  tops: RunSet[];
  warmupsDone: number;
  /**
   * Heaviest attempt made (max outs only), kg: the attempt as called, e.g. 102,
   * when the bar was within a noticeable gap of it (spring clips add 0.2 kg).
   */
  bestKg?: number;
}

export function summarize(run: Run): ExerciseSummary[] {
  return run.exercises.map((ex, i) => {
    const sets = run.sets.filter((s) => s.ex === i);
    const tops = sets.filter((s) => s.step.kind === 'working' || s.step.kind === 'attempt');
    const made = tops
      .filter((s) => s.status === 'done' && s.step.kind === 'attempt')
      .map((s) => (noticeableDiff(s.step.load.totalKg, s.step.targetKg, ex.unit) ? s.step.load.totalKg : s.step.targetKg));
    return {
      lift: ex.lift,
      unit: ex.unit,
      maxOut: ex.maxOut,
      tops,
      warmupsDone: sets.filter((s) => s.step.kind !== 'working' && s.step.kind !== 'attempt' && s.status === 'done').length,
      ...(made.length ? { bestKg: Math.max(...made) } : {}),
    };
  });
}

/** Max outs where a made attempt beats the saved max (or there's none saved). */
export function newMaxes(run: Run, profile: Profile): { lift: string; kg: number; unit: Unit; previousKg?: number }[] {
  return summarize(run)
    .filter((s) => s.bestKg !== undefined)
    .map((s) => ({ lift: s.lift, kg: s.bestKg!, unit: s.unit, previousKg: maxKgFor(profile, s.lift) }))
    .filter((m) => m.previousKg === undefined || m.kg > m.previousKg + 1e-9)
    .map(({ previousKg, ...m }) => (previousKg === undefined ? m : { ...m, previousKg }));
}
