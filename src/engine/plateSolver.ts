import { type Equipment, type Plate, barKg, fixedKg, plateId } from './plates';
import { plateChange, transitionCost } from './plateTransitions';
import { toKg } from './units';

/**
 * Bounded plate search. Masses are compared in whole grams, so 45 lb plates
 * (20.41 kg) and 20 kg plates never get confused and sums are exact.
 */

/** One way to load the bar: plates per side, innermost (heaviest) first. */
export interface Config {
  plates: Plate[];
  totalKg: number;
  /** Plate thickness on one side, or null when any plate's thickness is unknown. */
  mm: number | null;
}

interface PlateType {
  plate: Plate;
  grams: number;
  max: number;
  mm?: number;
}

/** More plates than any sleeve takes. */
const MAX_PER_SIDE = 30;
const NODE_LIMIT = 300_000;
const RESULT_LIMIT = 400;

function plateTypes(eq: Equipment): PlateType[] {
  const types = eq.plates
    .filter((p) => p.available && (p.pairs === undefined || p.pairs > 0))
    .map((p) => {
      const kg = toKg(p.weight, p.unit);
      return {
        plate: { id: plateId(p), weight: p.weight, unit: p.unit, kg },
        grams: Math.round(kg * 1000),
        // Limited plates: matched pairs, so one of each pair per side.
        max: p.pairs ?? Infinity,
        mm: p.thicknessMm,
      };
    })
    .sort((a, b) => b.grams - a.grams);
  // Unlimited plates: never stack more of a size than it takes to match the next
  // size up when that size is unlimited too (at most 2 × 10 when 20s exist).
  // Keeps the search small and the loads sensible. A size with a set number of pairs
  // is limited by that number instead.
  const unlimited = types.map((t) => t.max === Infinity);
  for (let i = 0; i < types.length; i++) {
    if (!unlimited[i]) continue;
    types[i].max = i > 0 && unlimited[i - 1] ? Math.max(2, Math.ceil(types[i - 1].grams / types[i].grams)) : MAX_PER_SIDE;
  }
  return types;
}

/** Width the collar takes on the sleeve: 0 without collars, null when unknown. */
function collarMm(eq: Equipment): number | null {
  if (eq.collars.type === 'none') return 0;
  return eq.collarMm ?? null;
}

/**
 * Checks that the plates fit on the sleeve, when its length is known. A plate or
 * collar of unknown thickness can't be checked, so it passes as unverified.
 * The drawing's plate sizes are never used for this.
 */
function fits(eq: Equipment, types: PlateType[], counts: number[]): boolean {
  if (eq.sleeveMm === undefined) return true;
  let mm = collarMm(eq) ?? 0;
  for (let i = 0; i < types.length; i++) {
    if (!counts[i]) continue;
    if (types[i].mm === undefined) return true;
    mm += counts[i] * types[i].mm!;
  }
  return mm <= eq.sleeveMm;
}

export function fitStatus(cfg: Config, eq: Equipment): 'ok' | 'unverified' {
  if (eq.sleeveMm === undefined || cfg.mm === null) return cfg.plates.length ? 'unverified' : 'ok';
  return collarMm(eq) === null && cfg.plates.length ? 'unverified' : 'ok';
}

function toConfig(eq: Equipment, types: PlateType[], counts: number[]): Config {
  const plates: Plate[] = [];
  let mm: number | null = 0;
  for (let i = 0; i < types.length; i++) {
    for (let c = 0; c < counts[i]; c++) plates.push(types[i].plate);
    if (counts[i]) mm = mm === null || types[i].mm === undefined ? null : mm + counts[i] * types[i].mm!;
  }
  const side = plates.reduce((s, p) => s + p.kg, 0);
  // An empty bar carries no collars.
  return { plates, totalKg: plates.length ? fixedKg(eq) + 2 * side : barKg(eq), mm };
}

/** Grams per side needed to reach `totalKg`. */
function perSideGrams(eq: Equipment, totalKg: number): number {
  return Math.round(((totalKg - fixedKg(eq)) / 2) * 1000);
}

/** Smallest per-side miss any loadable combination can reach. */
function nearestGap(types: PlateType[], target: number, eq: Equipment): number {
  const n = types.length;
  const suffix: number[] = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + types[i].grams * Math.min(types[i].max, MAX_PER_SIDE);
  const counts = new Array(n).fill(0);
  let best = target; // the empty bar
  let nodes = 0;
  const dfs = (i: number, sum: number) => {
    if (++nodes > NODE_LIMIT) return;
    if (sum - target > best) return;
    if (sum + suffix[i] < target - best) return;
    if (i === n) {
      if (Math.abs(sum - target) < best && fits(eq, types, counts)) best = Math.abs(sum - target);
      return;
    }
    const t = types[i];
    const maxC = Math.max(0, Math.min(t.max, MAX_PER_SIDE, Math.floor((target + best - sum) / t.grams)));
    for (let c = maxC; c >= 0; c--) {
      counts[i] = c;
      dfs(i + 1, sum + c * t.grams);
    }
    counts[i] = 0;
  };
  dfs(0, 0);
  return best;
}

/** Every loadable combination with a per-side total in [lo, hi] grams. */
function within(types: PlateType[], lo: number, hi: number, eq: Equipment): number[][] {
  const n = types.length;
  const suffix: number[] = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) suffix[i] = suffix[i + 1] + types[i].grams * Math.min(types[i].max, MAX_PER_SIDE);
  const counts = new Array(n).fill(0);
  const out: number[][] = [];
  let nodes = 0;
  const dfs = (i: number, sum: number) => {
    if (out.length >= RESULT_LIMIT || ++nodes > NODE_LIMIT) return;
    if (sum > hi || sum + suffix[i] < lo) return;
    if (i === n) {
      if (sum >= lo && fits(eq, types, counts)) out.push([...counts]);
      return;
    }
    const t = types[i];
    const maxC = Math.max(0, Math.min(t.max, MAX_PER_SIDE, Math.floor((hi - sum) / t.grams)));
    for (let c = maxC; c >= 0; c--) {
      counts[i] = c;
      dfs(i + 1, sum + c * t.grams);
    }
    counts[i] = 0;
  };
  dfs(0, 0);
  return out;
}

const empty = (eq: Equipment): Config => ({ plates: [], totalKg: barKg(eq), mm: 0 });

/**
 * The loads that come closest to `targetKg`. All share the same total: the
 * smallest miss, and the lower weight when over and under miss equally. Several
 * plate arrangements can make that total. All of them are returned, fewest
 * plates first, so the ladder can pick the one that needs the fewest plate changes.
 */
export function closestConfigs(targetKg: number, eq: Equipment): Config[] {
  const types = plateTypes(eq);
  const target = perSideGrams(eq, targetKg);
  if (target <= 0 || types.length === 0) return [empty(eq)];
  const gap = nearestGap(types, target, eq);
  const found = within(types, Math.max(0, target - gap), target + gap, eq).map((c) => toConfig(eq, types, c));
  if (!found.length) return [empty(eq)];
  const diff = (c: Config) => Math.abs(c.totalKg - targetKg);
  const bestDiff = Math.min(...found.map(diff));
  const close = found.filter((c) => diff(c) <= bestDiff + 1e-6);
  const lowest = Math.min(...close.map((c) => c.totalKg));
  return close
    .filter((c) => c.totalKg <= lowest + 1e-6)
    .sort((a, b) => a.plates.length - b.plates.length || (a.mm ?? 0) - (b.mm ?? 0));
}

/** Every load whose total falls in [loKg, hiKg]. */
export function configsBetween(loKg: number, hiKg: number, eq: Equipment): Config[] {
  const types = plateTypes(eq);
  const lo = Math.max(0, perSideGrams(eq, loKg));
  const hi = perSideGrams(eq, hiKg);
  if (hi <= 0 || types.length === 0) return [];
  return within(types, Math.max(1, lo), hi, eq).map((c) => toConfig(eq, types, c));
}

/** Smallest total jump the plates allow: a pair of the lightest plate. */
export function smallestStepKg(eq: Equipment): number {
  const types = plateTypes(eq);
  return types.length ? 2 * types.at(-1)!.plate.kg : Infinity;
}

/**
 * Working-set ranking: closest, then lower when equally close, then fewest
 * plate changes from `previous`, then fewest plates, then least sleeve used.
 */
export function bestConfig(targetKg: number, eq: Equipment, previous: Plate[] = []): Config {
  const cost = (c: Config) => transitionCost(plateChange(previous, c.plates));
  return closestConfigs(targetKg, eq).sort(
    (a, b) => cost(a) - cost(b) || a.plates.length - b.plates.length || (a.mm ?? 0) - (b.mm ?? 0),
  )[0];
}
