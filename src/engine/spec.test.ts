/**
 * The loading-engine spec's test cases (numbered as in the spec), plus checks
 * for each engine module.
 */
import { describe, expect, it } from 'vitest';
import { ATTEMPT_PROFILES, MISS_OPTIONS, nextAfterMiss, planAttempts } from './attempts';
import { defaultCollars } from './collars';
import { PRESETS, plateSet } from './defaults';
import { classify } from './exercises';
import { type SessionInput, type Step, buildLadder, planSession } from './ladder';
import { maxKgFor } from './maxes';
import { bestConfig, closestConfigs } from './plateSolver';
import { changeText, plateChange, totalPlateChanges } from './plateTransitions';
import { type Equipment, type Plate, fixedKg, solveLoad } from './plates';
import { stageOf, toleranceKg } from './rounding';
import { complete, editStep, nextStep, skip, startProgress } from './session';
import { formatDiff, formatWeight, fromKg, toKg } from './units';
import { validateLadder } from './validation';
import { getWarmupPercentages, warmupPercentages, warmupReps } from './warmupProfiles';

const preset = (id: string): Equipment => structuredClone(PRESETS.find((p) => p.id === id)!.equipment);
const kgBar = (plates: string[], collars = defaultCollars('none')): Equipment => ({
  barWeight: 20,
  barUnit: 'kg',
  collars,
  plates: plateSet(plates),
});
const ALL_KG = ['25kg', '20kg', '15kg', '10kg', '5kg', '2.5kg', '1.25kg'];
const ids = (ps: Plate[]) => ps.map((p) => p.id);
const sideKg = (ps: Plate[]) => ps.reduce((s, p) => s + p.kg, 0);
const base: SessionInput = { sport: 'oly', lift: 'Snatch', targetKg: 90, planUnit: 'kg', reps: 1, sets: 1, maxAttempt: false };

/** Every ladder the engine builds has to pass validation. */
function valid(input: SessionInput, eq: Equipment): Step[] {
  const steps = buildLadder(input, eq);
  const tops = input.maxAttempt ? [] : (input.work ?? [{ targetKg: input.targetKg }]).map((w) => w.targetKg);
  expect(validateLadder(steps, eq, tops)).toEqual([]);
  return steps;
}

describe('spec test cases', () => {
  it('1: 20 kg bar, 100 kg, no collars → 40 kg per side, 25 + 15', () => {
    const cfg = bestConfig(100, kgBar(ALL_KG));
    expect(sideKg(cfg.plates)).toBe(40);
    expect(ids(cfg.plates)).toEqual(['25kg', '15kg']);
  });

  it('2: competition collars → 37.5 kg per side', () => {
    const cfg = bestConfig(100, kgBar(ALL_KG, defaultCollars('comp')));
    expect(sideKg(cfg.plates)).toBe(37.5);
    expect(cfg.plates).toHaveLength(3);
    expect(cfg.totalKg).toBe(100);
  });

  it('3: 45 lb bar, 100 lb, no collars → 25 + 2.5 lb per side', () => {
    const cfg = bestConfig(toKg(100, 'lb'), preset('lb'));
    expect(ids(cfg.plates)).toEqual(['25lb', '2.5lb']);
    expect(fromKg(cfg.totalKg, 'lb')).toBeCloseTo(100, 9);
  });

  it('4: 25 + 20 + 15 per side with competition collars → 145 kg', () => {
    const eq = kgBar(['25kg', '20kg', '15kg'], defaultCollars('comp'));
    expect(fixedKg(eq) + 2 * (25 + 20 + 15)).toBe(145);
    expect(bestConfig(145, eq).totalKg).toBe(145);
  });

  it('5: 140 kg on a 45 lb bar with lb plates → 310 lb, 140.61 kg', () => {
    const cfg = bestConfig(140, preset('lb'));
    expect(fromKg(cfg.totalKg, 'lb')).toBeCloseTo(310, 9);
    expect(formatWeight(cfg.totalKg, 'kg')).toBe('140.61 kg');
    expect(formatDiff(cfg.totalKg, 140, 'kg')).toBe('0.61 kg over');
  });

  it('6: 90 kg snatch single on a 104 kg max is 86.54%, six warm-up candidates', () => {
    const intensity = (90 / 104) * 100;
    expect(intensity.toFixed(2)).toBe('86.54');
    expect(getWarmupPercentages(intensity)).toEqual([40, 55, 70, 80, 90, 95]);
  });

  it('7: each lift uses its own max', () => {
    const profile = {
      maxes: {
        'Clean & Jerk': { weight: 114, unit: 'kg' as const },
        Clean: { weight: 120, unit: 'kg' as const },
      },
    };
    expect(maxKgFor(profile, 'Clean & Jerk')).toBe(114);
    expect(maxKgFor(profile, 'Clean')).toBe(120);
    expect(maxKgFor(profile, 'Power Clean')).toBeUndefined();
    // Same 105 kg work: 92% of the C&J max but 87.5% of the Clean max.
    const cj = planSession({ ...base, lift: 'Clean & Jerk', targetKg: 105, maxKg: 114 }, preset('kg'));
    const cl = planSession({ ...base, lift: 'Clean', targetKg: 105, maxKg: 120 }, preset('kg'));
    expect(cj.steps.every((s) => s.kind !== 'warmup-heavy' || s.pct! < 100)).toBe(true);
    expect(cj.steps[0].reps).toBe(3); // Clean & Jerk technique reps
    expect(cl.steps[0].reps).toBe(5); // Clean: technical lift
  });

  it('8: limited plates never exceed the pairs on hand', () => {
    const eq = kgBar([]);
    eq.plates = [
      { weight: 25, unit: 'kg', available: true, pairs: 1 },
      { weight: 10, unit: 'kg', available: true, pairs: 3 },
      { weight: 5, unit: 'kg', available: true, pairs: 1 },
    ];
    const cfg = bestConfig(140, eq); // 60 per side wanted
    const count = (id: string) => cfg.plates.filter((p) => p.id === id).length;
    expect(count('25kg')).toBeLessThanOrEqual(1);
    expect(count('10kg')).toBeLessThanOrEqual(3);
    expect(sideKg(cfg.plates)).toBe(60); // 25 + 10 + 10 + 10 + 5
    valid({ ...base, lift: 'Squat', sport: 'pl', targetKg: 140, reps: 5 }, eq);
  });

  it('9: mixed kg and lb plates convert exactly and load evenly', () => {
    const eq = kgBar(['25kg', '45lb']);
    const target = 20 + 2 * (25 + toKg(45, 'lb'));
    const cfg = bestConfig(target, eq);
    expect(ids(cfg.plates)).toEqual(['25kg', '45lb']);
    expect(toKg(45, 'lb')).toBe(20.41165665);
    expect(cfg.totalKg).toBeCloseTo(110.8233133, 6);
    expect(changeText(plateChange([], cfg.plates))).toBe('Add 25 kg + 45 lb per side');
  });

  it('10: a load too long for the sleeve is rejected when sizes are known', () => {
    const eq: Equipment = {
      ...kgBar([]),
      sleeveMm: 100,
      plates: [{ weight: 25, unit: 'kg', available: true, thicknessMm: 58 }],
    };
    // Two 25s (116 mm) don't fit 100 mm: the closest load that fits is one.
    const cfg = bestConfig(120, eq);
    expect(ids(cfg.plates)).toEqual(['25kg']);
    expect(cfg.totalKg).toBe(70);
    // Unknown sizes can't be checked, so both go on, unverified.
    const unknown = { ...eq, plates: [{ weight: 25, unit: 'kg' as const, available: true }] };
    expect(bestConfig(120, unknown).plates).toHaveLength(2);
  });

  it('11: very light work drops redundant warm-ups', () => {
    const steps = valid({ ...base, lift: 'Squat', sport: 'pl', targetKg: 30, reps: 10, sets: 3 }, preset('kg'));
    const totals = steps.map((s) => s.load.totalKg);
    expect(new Set(totals).size).toBe(totals.length);
    expect(steps.filter((s) => s.kind.startsWith('warmup')).length).toBeLessThanOrEqual(1);
  });

  it('12: steps can be skipped or edited without losing progress', () => {
    const steps = buildLadder({ ...base, targetKg: 90 }, preset('kg'));
    let p = startProgress(steps);
    p = complete(p, 0);
    p = skip(p, 1);
    p = editStep(p, 2, { reps: 1 });
    expect(p.status.slice(0, 3)).toEqual(['done', 'skipped', 'todo']);
    expect(p.steps[2].reps).toBe(1);
    expect(nextStep(p)).toBe(2);
  });

  it('13: a missed attempt never goes up on its own', () => {
    const step = 2.5;
    expect(MISS_OPTIONS).toEqual(['repeat', 'reduce', 'edit', 'end']);
    expect(nextAfterMiss(180, 'repeat', { stepKg: step })).toEqual({ kg: 180, needsConfirmation: true });
    expect(nextAfterMiss(180, 'reduce', { stepKg: step })!.kg).toBe(177.5);
    expect(nextAfterMiss(180, 'end', { stepKg: step })).toBeNull();
    expect(nextAfterMiss(180, 'edit', { stepKg: step })!.kg).toBe(180);
  });

  it('14: 25 + 15 → 25 + 15 + 5 beats 25 + 20', () => {
    const eq = kgBar(ALL_KG);
    const prev = bestConfig(100, eq).plates; // 25 + 15
    expect(ids(prev)).toEqual(['25kg', '15kg']);
    expect(ids(solveLoad(110, eq, prev).perSide)).toEqual(['25kg', '15kg', '5kg']);
  });

  it('15: a goal below the usual 2nd attempt rebuilds the attempts, with a note', () => {
    const plan = planAttempts(200, 190, 'pl', 'kg'); // usual 2nd would be 192.5
    expect(plan.note).toBeTruthy();
    const [a, b, c] = plan.attempts;
    expect(c).toBe(190);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    const normal = planAttempts(200, 205, 'pl', 'kg');
    expect(normal.note).toBeUndefined();
  });

  it('16: with no exact load, the closest is returned with a signed difference', () => {
    const eq = kgBar(['25kg', '10kg']);
    const cfg = bestConfig(107, eq); // 43.5 per side wanted
    expect(cfg.totalKg).toBe(110);
    expect(formatDiff(cfg.totalKg, 107, 'kg')).toBe('3 kg over');
  });
});

describe('exercise classification', () => {
  it('lets the lift, not the sport, decide the warm-up', () => {
    expect(classify('Back Squat', 'oly').family).toBe('squat');
    expect(classify('Snatch', 'pl').family).toBe('technical');
    expect(classify('Clean & Jerk', 'oly').family).toBe('cleanJerk');
    expect(classify('Clean Pull', 'oly')).toMatchObject({ family: 'pull', emptyBar: false });
    expect(classify('Snatch Pull', 'oly').family).toBe('pull');
    expect(classify('Deadlift', 'pl')).toMatchObject({ family: 'deadlift', emptyBar: false });
    expect(classify('Hang Power Clean', 'oly').family).toBe('technical');
    expect(classify('Push Press', 'oly').family).toBe('bench');
  });

  it('starts pulls and deadlifts loaded, not on an empty bar', () => {
    const steps = valid({ ...base, sport: 'pl', lift: 'Deadlift', targetKg: 200, reps: 3, maxKg: 230 }, preset('kg'));
    expect(steps[0].kind).not.toBe('bar');
  });
});

describe('warm-up profiles', () => {
  it('uses intensity bands, or reps when no max is known', () => {
    expect(getWarmupPercentages(45)).toEqual([50, 75]);
    expect(getWarmupPercentages(97)).toEqual([35, 50, 65, 75, 83, 90, 95, 97]);
    expect(warmupPercentages({ reps: 1 })).toEqual([40, 55, 70, 80, 90, 95]);
    expect(warmupPercentages({ reps: 12 })).toEqual([50, 75]);
  });

  it('gives Efficient fewer warm-ups and Conservative more', () => {
    const n = (style: 'efficient' | 'standard' | 'conservative') => warmupPercentages({ reps: 5, style }).length;
    expect(n('efficient')).toBeLessThan(n('standard'));
    expect(n('conservative')).toBeGreaterThan(n('standard'));
  });

  it('sets warm-up reps by lift family', () => {
    expect(warmupReps('technical', 40)).toBe(3);
    expect(warmupReps('technical', 75)).toBe(2);
    expect(warmupReps('technical', 85)).toBe(1);
    expect(warmupReps('squat', 50)).toBe(5);
    expect(warmupReps('bench', 30)).toBe(8);
    expect(warmupReps('deadlift', 60)).toBe(2);
  });

  it('keeps working sets exactly as prescribed', () => {
    const steps = valid({ ...base, lift: 'Squat', sport: 'pl', targetKg: 140, reps: 5, sets: 3 }, preset('kg'));
    expect(steps.at(-1)).toMatchObject({ kind: 'working', reps: 5, sets: 3, targetKg: 140 });
    expect(steps.at(-1)!.load.totalKg).toBe(140);
  });
});

describe('smart rounding', () => {
  it('turns the spec progression into practical numbers', () => {
    const steps = valid({ ...base, maxKg: 104 }, preset('kg'));
    expect(steps.map((s) => s.load.totalKg)).toEqual([20, 35, 50, 65, 70, 80, 85, 90]);
  });

  it('stays within tolerance or a plain number no more than 2.5 kg away', () => {
    const steps = valid({ ...base, lift: 'Squat', sport: 'pl', targetKg: 182.5, reps: 3, maxKg: 200 }, preset('kg'));
    for (const s of steps.filter((x) => x.kind.startsWith('warmup'))) {
      const raw = (182.5 * s.pct!) / 100;
      expect(Math.abs(s.load.totalKg - raw)).toBeLessThanOrEqual(Math.max(toleranceKg(stageOf(s.pct!), raw), 2.5) + 1e-9);
    }
  });

  it('can be turned off: warm-ups then land as close as possible to the exact %', () => {
    const steps = buildLadder({ ...base, maxKg: 104 }, preset('kg'), { style: 'standard', smartRounding: false });
    const warm = steps.filter((s) => s.kind.startsWith('warmup'));
    for (const s of warm) expect(Math.abs(s.load.totalKg - (90 * s.pct!) / 100)).toBeLessThanOrEqual(0.25 + 1e-9);
  });
});

describe('plate transitions', () => {
  it('counts moves from the outside in', () => {
    const p = (w: number): Plate => ({ id: `${w}kg`, weight: w, unit: 'kg', kg: w });
    const c = plateChange([p(25), p(20), p(5)], [p(25), p(20), p(10)]);
    expect(ids(c.removed)).toEqual(['5kg']);
    expect(ids(c.added)).toEqual(['10kg']);
    expect(totalPlateChanges(c)).toBe(4);
    expect(changeText(c)).toBe('Remove 5 kg, then add 10 kg per side');
    const strip = plateChange([p(25), p(10), p(5)], [p(25), p(15), p(10)]);
    expect(ids(strip.removed)).toEqual(['5kg', '10kg']);
    expect(changeText(strip)).toBe('Remove 5 and 10 kg, then add 15 and 10 kg per side');
    expect(changeText(plateChange([p(20), p(10)], [p(20), p(10), p(5)]))).toBe('Add 5 kg per side');
    expect(changeText(plateChange([p(20)], [p(20)]))).toBeNull();
  });
});

describe('max attempt mode', () => {
  it('warms up from the current max, not the goal', () => {
    const steps = valid({ ...base, sport: 'pl', lift: 'Squat', maxAttempt: true, maxKg: 200, targetKg: 215 }, preset('kg'));
    const warm = steps.filter((s) => s.kind.startsWith('warmup'));
    const opener = steps.find((s) => s.label === 'Opener')!;
    expect(opener.load.totalKg).toBe(180);
    expect(Math.max(...warm.map((s) => s.load.totalKg))).toBeLessThanOrEqual(0.85 * 200 + 2.5);
    expect(ATTEMPT_PROFILES.pl.warmups).toHaveLength(6);
  });

  it('never prescribes a PR on its own: only the chosen goal can exceed the max', () => {
    const [a, b] = planAttempts(114, 120, 'oly', 'kg').attempts;
    expect(a).toBeLessThan(114);
    expect(b).toBeLessThan(114);
  });

  it('uses meet-style jumps: 1 kg Olympic, 2.5 kg powerlifting, 5 lb', () => {
    expect(planAttempts(114, 116, 'oly', 'kg').attempts.slice(0, 2)).toEqual([106, 110]);
    const [a, b] = planAttempts(toKg(500, 'lb'), toKg(510, 'lb'), 'pl', 'lb').attempts;
    expect(fromKg(a, 'lb')).toBeCloseTo(450, 6);
    expect(fromKg(b, 'lb')).toBeCloseTo(480, 6);
  });
});

describe('collars', () => {
  it('leaves light collars out when asked, but never competition collars', () => {
    expect(fixedKg({ ...kgBar([], defaultCollars('lever')), ignoreLightCollars: true })).toBe(20);
    expect(fixedKg({ ...kgBar([], defaultCollars('comp')), ignoreLightCollars: true })).toBe(25);
  });

  it('keeps the empty bar bare unless collars are included', () => {
    const eq = kgBar(ALL_KG, defaultCollars('comp'));
    expect(buildLadder({ ...base, targetKg: 100 }, eq)[0].load.totalKg).toBe(20);
    expect(buildLadder({ ...base, targetKg: 100 }, { ...eq, collarsOnEmptyBar: true })[0].load.totalKg).toBe(25);
  });
});

describe('performance', () => {
  it('plans sessions quickly with every plate turned on', () => {
    const all: Equipment = { ...preset('kg'), plates: plateSet([...ALL_KG, '2kg', '1.5kg', '1kg', '0.5kg', '55lb', '45lb', '35lb', '25lb', '10lb', '5lb', '2.5lb', '1.25lb']) };
    const start = performance.now();
    for (const kg of [60, 97.5, 143, 211, 287.5]) valid({ ...base, lift: 'Squat', sport: 'pl', targetKg: kg, reps: 1 }, all);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it('closest loads all share one total', () => {
    const totals = new Set(closestConfigs(143, preset('kg')).map((c) => c.totalKg));
    expect(totals.size).toBe(1);
  });
});
