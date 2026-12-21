import { ATTEMPT_LABELS, ATTEMPT_PROFILES, planAttempts } from './attempts';
import { classify } from './exercises';
import { type Config, bestConfig, closestConfigs, configsBetween, fitStatus, smallestStepKg } from './plateSolver';
import { type Change, plateChange, transitionCost } from './plateTransitions';
import { type Equipment, type Load, countedCollarsKg, emptyBarKg, fixedKg } from './plates';
import { incrementKg, offGrid, stageOf, toleranceKg } from './rounding';
import type { Unit } from './units';
import { type WarmupStyle, emptyBarReps, warmupPercentages, warmupReps } from './warmupProfiles';

export type Sport = 'pl' | 'oly';
export type StepKind = 'bar' | 'warmup-light' | 'warmup-heavy' | 'working' | 'attempt';
export type { WarmupStyle };

/** One group of working sets, e.g. 2 × 2 at 100 kg. */
export interface WorkSet {
  sets: number;
  reps: number;
  targetKg: number;
  /** Set when entered as a percentage of the lifter's max. */
  percent?: number;
}

export interface SessionInput {
  sport: Sport;
  lift: string;
  /** Working weight of the first group, or the 3rd-attempt goal in max mode. */
  targetKg: number;
  planUnit: Unit;
  reps: number;
  sets: number;
  maxAttempt: boolean;
  /** Set when the weight was entered as a percentage of the lifter's max. */
  percent?: number;
  /**
   * Working set groups in the order they're done, e.g. 1 × 2 at 70%, then 1 × 1 at 80%.
   * When missing, the single group is targetKg / sets / reps.
   */
  work?: WorkSet[];
  /**
   * The lifter's current 1RM for THIS lift (a Clean max is not a Clean & Jerk
   * max). Sets warm-up intensity, and the opener and 2nd in max mode. May be a
   * reference max, e.g. for pulls, where work above 100% is normal.
   */
  maxKg?: number;
  /**
   * An earlier exercise in the session already warmed this one up (see
   * planWorkout): no empty bar, one warm-up fewer, and none below
   * PRIMED_FLOOR_PCT of the work.
   */
  primed?: boolean;
}

/** A primed exercise skips warm-ups below this % of its first working load (or current max). */
export const PRIMED_FLOOR_PCT = 50;

export interface WarmupPrefs {
  style: WarmupStyle;
  /** Round warm-ups to practical jumps (5 kg / 10 lb early, finer near the work). */
  smartRounding: boolean;
}

export const DEFAULT_PREFS: WarmupPrefs = { style: 'standard', smartRounding: true };

/** The style one step shorter, for exercises an earlier one already warmed up. */
const SHORTER: Record<WarmupStyle, WarmupStyle> = {
  conservative: 'standard',
  standard: 'efficient',
  efficient: 'efficient',
};

/** The working set groups of a session, old single-group sessions included. */
export function workSets(input: SessionInput): WorkSet[] {
  if (input.work?.length) return input.work;
  return [{ sets: input.sets, reps: input.reps, targetKg: input.targetKg, percent: input.percent }];
}

export interface Step {
  kind: StepKind;
  label: string;
  /** What was asked for: the exact working weight or attempt, or the rounded warm-up target. */
  targetKg: number;
  load: Load;
  reps: number;
  sets: number;
  /** Plates to take off and put on, from the step before. */
  change: Change;
  /** Whether the load is known to fit the sleeve ('unverified' when dimensions are unknown). */
  fit: 'ok' | 'unverified';
  /** Warm-ups: % of the first working weight (or of the max, in max mode). */
  pct?: number;
}

export interface Ladder {
  steps: Step[];
  /** Something the lifter should confirm, e.g. attempts rebuilt from a low goal. */
  note?: string;
}

const EPS = 1e-6;

/*
 * Costs the ladder planner weighs when it picks warm-up loads. Lower is better.
 * - OFF_GRID: per increment step that a warm-up sits off a round number.
 * - OFF_COARSE: per step off the early jumps (5 kg or 10 lb). Heavy warm-ups
 *   still land on plain numbers when they are close enough.
 * - FROM_RAW: per step that a warm-up strays from its exact percentage.
 * - PER_PLATE: per plate on each side, so loads use few plates.
 * - SKIP: for dropping a warm-up. The planner drops one only when it can't fit
 *   between its neighbours.
 * - MAX_CANDIDATES: loads kept per warm-up. The limit keeps planning fast on phones.
 */
const OFF_GRID = 2;
const OFF_COARSE = 2;
const FROM_RAW = 0.5;
const PER_PLATE = 0.4;
const SKIP = 1000;
const MAX_PLAIN_REACH_KG = 2.5;
const MAX_CANDIDATES = 10;

/** Simpler loads first: a small cost per plate, then least sleeve as a tie-breaker. */
const tidy = (c: Config) => PER_PLATE * c.plates.length + 0.00001 * (c.mm ?? 0);

interface Candidate {
  cfg: Config;
  cost: number;
}

interface WarmupPlan {
  raw: number;
  /** Rounded target shown for the step. */
  target: number;
  pct: number;
  reps: number;
  candidates: Candidate[];
}

/** Candidate loads for one warm-up, each with how far from practical it is. */
function warmupCandidates(
  raw: number,
  pctOfTop: number,
  eq: Equipment,
  unit: Unit,
  prefs: WarmupPrefs,
): { target: number; candidates: Candidate[] } {
  if (!prefs.smartRounding) {
    const exact = closestConfigs(raw, eq);
    return { target: raw, candidates: exact.slice(0, MAX_CANDIDATES).map((cfg) => ({ cfg, cost: 0 })) };
  }
  const stage = stageOf(pctOfTop);
  const inc = incrementKg(stage, unit, smallestStepKg(eq));
  // Round numbers are judged on bar + plates: spring clips shouldn't make 135 lb "135.44".
  const collars = countedCollarsKg(eq);
  const target = Math.round((raw - collars) / inc) * inc + collars;
  const tol = toleranceKg(stage, raw);
  const coarse = incrementKg('early', unit, smallestStepKg(eq));
  // The nearest plain number (5 kg / 10 lb) is also in reach when it's no more
  // than 2.5 kg away, as when 63 kg becomes 65 kg.
  const plain = Math.round((raw - collars) / coarse) * coarse + collars;
  const reach = Math.abs(plain - raw) <= MAX_PLAIN_REACH_KG + EPS ? [plain] : [];
  const lo = Math.min(raw - tol, target, ...reach);
  const hi = Math.max(raw + tol, target, ...reach);
  let cfgs = configsBetween(lo, hi, eq);
  // Nothing practical within tolerance: the closest real load, difference shown.
  if (!cfgs.length) cfgs = closestConfigs(raw, eq);
  const candidates = cfgs
    .map((cfg) => ({
      cfg,
      cost:
        OFF_GRID * offGrid(cfg.totalKg - collars, inc) +
        OFF_COARSE * offGrid(cfg.totalKg - collars, coarse) +
        (FROM_RAW * Math.abs(cfg.totalKg - raw)) / inc +
        tidy(cfg),
    }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, MAX_CANDIDATES);
  return { target, candidates };
}


/**
 * Picks one load per step to minimise plate handling over the whole session
 * (dynamic programming over a few candidates per step). Warm-ups must climb and
 * stay below the first working load. A warm-up that can't do both is dropped.
 * Working loads are always the closest possible to what was prescribed.
 */
function optimise(start: Config, warmups: WarmupPlan[], tops: Config[][]): { warm: (Config | null)[]; tops: Config[] } {
  type State = { cfg: Config; cost: number; path: (Config | null)[] };
  const key = (c: Config) => c.plates.map((p) => p.id).join(',');
  const firstTopKg = tops[0][0].totalKg;
  let states: State[] = [{ cfg: start, cost: 0, path: [] }];

  const layer = (options: Candidate[], optional: boolean, climbing: boolean) => {
    const next = new Map<string, State>();
    const put = (s: State) => {
      const k = key(s.cfg);
      const had = next.get(k);
      if (!had || s.cost < had.cost - EPS) next.set(k, s);
    };
    for (const s of states) {
      if (optional) put({ cfg: s.cfg, cost: s.cost + SKIP, path: [...s.path, null] });
      for (const o of options) {
        if (climbing && (o.cfg.totalKg <= s.cfg.totalKg + EPS || o.cfg.totalKg >= firstTopKg - EPS)) continue;
        const move = transitionCost(plateChange(s.cfg.plates, o.cfg.plates));
        put({ cfg: o.cfg, cost: s.cost + move + o.cost, path: [...s.path, o.cfg] });
      }
    }
    states = [...next.values()];
  };

  for (const w of warmups) layer(w.candidates, true, true);
  for (const t of tops) layer(t.map((cfg) => ({ cfg, cost: tidy(cfg) })), false, false);

  const best = states.reduce((a, b) => (b.cost < a.cost ? b : a));
  return { warm: best.path.slice(0, warmups.length), tops: best.path.slice(warmups.length) as Config[] };
}

interface Top {
  kind: 'working' | 'attempt';
  label: string;
  targetKg: number;
  reps: number;
  sets: number;
}

/**
 * Builds the session: empty-bar technique work where the lift uses it,
 * warm-ups, then the working sets (or the three attempts) exactly as prescribed.
 */
export function planSession(input: SessionInput, eq: Equipment, prefs: WarmupPrefs = DEFAULT_PREFS): Ladder {
  const ex = classify(input.lift, input.sport);
  const unit = input.planUnit;
  const max = input.maxKg && input.maxKg > 0 ? input.maxKg : undefined;
  let note: string | undefined;
  let tops: Top[];
  /** [raw kg, reps or null for the rep table] */
  let raws: { raw: number; reps: number | null }[];

  if (input.maxAttempt) {
    // Old sessions saved before current maxes were asked for fall back to the goal.
    const current = max ?? input.targetKg;
    const plan = planAttempts(current, input.targetKg, ex.discipline, unit);
    note = plan.note;
    tops = plan.attempts.map((kg, i) => ({ kind: 'attempt', label: ATTEMPT_LABELS[i], targetKg: kg, reps: 1, sets: 1 }));
    raws = ATTEMPT_PROFILES[ex.discipline].warmups
      .filter(([pct], i, all) => !input.primed || pct >= PRIMED_FLOOR_PCT || i === all.length - 1)
      .map(([pct, reps]) => ({ raw: (current * pct) / 100, reps }));
  } else {
    const groups = workSets(input);
    tops = groups.map((w) => ({ kind: 'working', label: 'Working', targetKg: w.targetKg, reps: w.reps, sets: w.sets }));
    const w0 = groups[0].targetKg;
    const intensity = max ? (w0 / max) * 100 : undefined;
    let pcts = warmupPercentages({ intensity, reps: groups[0].reps, style: prefs.style });
    if (input.primed) {
      // One band fewer, starting no lower than the floor. The top warm-up always stays.
      const shorter = warmupPercentages({ intensity, reps: groups[0].reps, style: SHORTER[prefs.style] });
      const kept = shorter.filter((p) => p >= PRIMED_FLOOR_PCT);
      pcts = kept.length ? kept : pcts.slice(-1);
    }
    raws = pcts.map((pct) => ({ raw: (w0 * pct) / 100, reps: null }));
  }

  const fixed = fixedKg(eq);
  const finish = (steps: Step[]): Ladder => ({ steps, ...(note ? { note } : {}) });

  // Work at or below the bar: nothing to warm up, the bar goes up bare.
  if (tops[0].targetKg <= fixed + EPS) {
    const bare = closestConfigs(0, eq)[0];
    return finish(
      tops.map((t) => ({ ...t, load: { perSide: [], totalKg: bare.totalKg }, change: { removed: [], added: [] }, fit: 'ok' })),
    );
  }

  const topConfigs = tops.map((t) => closestConfigs(t.targetKg, eq));
  const firstTopKg = topConfigs[0][0].totalKg;

  const warmups: WarmupPlan[] = [];
  for (const { raw, reps } of raws) {
    // No loads at or below the bar, none at or above the work.
    if (raw <= fixed + EPS || raw >= firstTopKg - EPS) continue;
    const pct = (raw / tops[0].targetKg) * 100;
    const { target, candidates } = warmupCandidates(raw, pct, eq, unit, prefs);
    warmups.push({ raw, target, pct, reps: reps ?? warmupReps(ex.family, pct), candidates });
  }

  const start: Config = { plates: [], totalKg: emptyBarKg(eq), mm: 0 };
  const chosen = optimise(start, warmups, topConfigs);

  const steps: Step[] = [];
  let prev: Config = start;
  const push = (s: Omit<Step, 'change' | 'fit'>, cfg: Config) => {
    steps.push({ ...s, change: plateChange(prev.plates, cfg.plates), fit: fitStatus(cfg, eq) });
    prev = cfg;
  };

  const barReps = input.primed ? null : emptyBarReps(ex.family);
  if (barReps !== null) {
    const emptyBar = { perSide: [], totalKg: start.totalKg };
    push({ kind: 'bar', label: 'Empty Bar', targetKg: start.totalKg, load: emptyBar, reps: barReps, sets: 1 }, start);
  }
  warmups.forEach((w, i) => {
    const cfg = chosen.warm[i];
    if (!cfg) return;
    push(
      {
        kind: w.pct < 60 ? 'warmup-light' : 'warmup-heavy',
        label: 'Warm-Up',
        targetKg: w.target,
        load: { perSide: cfg.plates, totalKg: cfg.totalKg },
        reps: w.reps,
        sets: 1,
        pct: w.pct,
      },
      cfg,
    );
  });
  tops.forEach((t, i) => {
    const cfg = chosen.tops[i] ?? bestConfig(t.targetKg, eq, prev.plates);
    push({ ...t, load: { perSide: cfg.plates, totalKg: cfg.totalKg } }, cfg);
  });
  return finish(steps);
}

/** The steps of a session (see planSession for the note). */
export function buildLadder(input: SessionInput, eq: Equipment, prefs: WarmupPrefs = DEFAULT_PREFS): Step[] {
  return planSession(input, eq, prefs).steps;
}
