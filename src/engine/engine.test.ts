import { describe, expect, it } from 'vitest';
import { defaultCollars } from './collars';
import { KG_PLATES, LB_PLATES, PRESETS, plateSet } from './defaults';
import { plateLook } from './plateLook';
import { type SessionInput, buildLadder } from './ladder';
import { type Equipment, fixedKg, solveLoad } from './plates';
import { formatDiff, formatWeight, noticeableDiff, spokenWeight, toKg } from './units';

const preset = (id: string): Equipment => PRESETS.find((p) => p.id === id)!.equipment;
const lbGym = preset('lb');
const kgComp: Equipment = { ...preset('kg'), collars: defaultCollars('comp') };
const ids = (eq: Equipment, kg: number, prev = solveLoad(0, eq).perSide) =>
  solveLoad(kg, eq, prev).perSide.map((p) => p.id);

describe('units', () => {
  it('converts exactly: a 55 lb plate is 24.95 kg, not 25', () => {
    expect(toKg(55, 'lb')).toBeCloseTo(24.948, 3);
    expect(formatWeight(toKg(55, 'lb'), 'kg')).toBe('24.95 kg');
  });

  it('formats both units', () => {
    expect(formatWeight(toKg(310, 'lb'), 'kg')).toBe('140.61 kg');
    expect(formatWeight(140, 'lb')).toBe('308.6 lb');
  });

  it('describes differences, or null when exact', () => {
    expect(formatDiff(toKg(310, 'lb'), 140, 'kg')).toBe('0.61 kg over');
    expect(formatDiff(100, 100, 'kg')).toBeNull();
  });
});

describe('solveLoad', () => {
  it('loads a kg target exactly with kg plates and comp collars', () => {
    // 20 kg bar + 5 kg collars; 57.5 kg per side
    expect(ids(kgComp, 140)).toEqual(['25kg', '25kg', '5kg', '2.5kg']);
    expect(solveLoad(140, kgComp).totalKg).toBeCloseTo(140, 6);
  });

  it('counts both collars of each type, in either unit', () => {
    expect(fixedKg({ ...kgComp, collars: defaultCollars('none') })).toBe(20);
    expect(fixedKg({ ...kgComp, collars: defaultCollars('spring') })).toBeCloseTo(20.2, 6);
    expect(fixedKg({ ...kgComp, collars: defaultCollars('lever') })).toBeCloseTo(21, 6);
    expect(fixedKg({ ...kgComp, collars: defaultCollars('comp') })).toBeCloseTo(25, 6);
    expect(fixedKg({ ...kgComp, collars: { type: 'custom', weight: 1, unit: 'lb' } })).toBeCloseTo(20 + 2 * toKg(1, 'lb'), 6);
  });

  it('gets as close as lb plates allow for a kg target', () => {
    const load = solveLoad(140, lbGym);
    expect(load.totalKg).toBeCloseTo(toKg(310, 'lb'), 6);
    expect(load.perSide.map((p) => p.id)).toEqual(['45lb', '45lb', '35lb', '5lb', '2.5lb']);
  });

  it('only uses plates the gym has', () => {
    const no35: Equipment = {
      ...lbGym,
      plates: lbGym.plates.map((p) => (p.weight === 35 ? { ...p, available: false } : p)),
    };
    const used = solveLoad(140, no35).perSide.map((p) => p.id);
    expect(used).not.toContain('35lb');
    expect(used).not.toContain('55lb');
    expect(solveLoad(140, no35).totalKg).toBeCloseTo(toKg(310, 'lb'), 6);
  });

  it('handles very heavy loads quickly', () => {
    const start = performance.now();
    const load = solveLoad(toKg(1000, 'lb'), lbGym);
    expect(load.totalKg).toBeCloseTo(toKg(1000, 'lb'), 6);
    expect(load.perSide.filter((p) => p.id === '45lb').length).toBeGreaterThanOrEqual(10);
    expect(performance.now() - start).toBeLessThan(200);
  });

  it('treats 55 lb plates as their real weight', () => {
    const eq: Equipment = {
      barWeight: 20,
      barUnit: 'kg',
      collars: defaultCollars('none'),
      plates: [{ weight: 55, unit: 'lb', available: true }],
    };
    const load = solveLoad(70, eq);
    expect(load.perSide.map((p) => p.id)).toEqual(['55lb']);
    expect(formatDiff(load.totalKg, 70, 'kg')).toBe('0.1 kg under');
  });

  it('uses the fewest plates, then builds on plates already on the bar', () => {
    const target = toKg(45 + 2 * 70, 'lb'); // 70 lb per side
    expect(ids(lbGym, target)).toEqual(['45lb', '25lb']);
    const prev = solveLoad(toKg(45 + 2 * 60, 'lb'), lbGym).perSide; // 35 + 25
    expect(prev.map((p) => p.id)).toEqual(['35lb', '25lb']);
    // Fewer plate changes beat fewer plates: add a 10 rather than swap the 25 for a 35.
    expect(ids(lbGym, target, prev)).toEqual(['35lb', '25lb', '10lb']);
  });

  it('returns the empty bar for targets at or below it', () => {
    // Nothing to load: the bar goes up bare, without collars.
    expect(solveLoad(10, kgComp)).toEqual({ perSide: [], totalKg: 20 });
  });
});

describe('plate set', () => {
  it('offers every kg and lb change plate', () => {
    expect(KG_PLATES).toEqual(expect.arrayContaining([2.5, 2, 1.5, 1.25, 1, 0.5]));
    expect(LB_PLATES).toEqual(expect.arrayContaining([10, 5, 2.5, 1.25]));
  });

  it('gives every lb plate its own colour', () => {
    const colours = LB_PLATES.map((w) => plateLook({ id: '', weight: w, unit: 'lb', kg: toKg(w, 'lb') }, 'pl').color);
    expect(new Set(colours).size).toBe(LB_PLATES.length);
  });

  it('stays fast with every plate turned on', () => {
    const all: Equipment = { ...kgComp, plates: plateSet([...KG_PLATES.map((w) => `${w}kg`), ...LB_PLATES.map((w) => `${w}lb`)]) };
    const start = performance.now();
    for (let kg = 30; kg <= 400; kg += 7.3) {
      const load = solveLoad(kg, all);
      expect(Math.abs(load.totalKg - kg)).toBeLessThan(0.3);
    }
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('buildLadder', () => {
  const base: SessionInput = {
    sport: 'pl',
    lift: 'Squat',
    targetKg: 200,
    planUnit: 'kg',
    reps: 5,
    sets: 3,
    maxAttempt: false,
  };

  it('climbs strictly and ends on the working weight', () => {
    const steps = buildLadder(base, kgComp);
    const totals = steps.map((s) => s.load.totalKg);
    for (let i = 1; i < totals.length; i++) expect(totals[i]).toBeGreaterThan(totals[i - 1]);
    const last = steps.at(-1)!;
    expect(last).toMatchObject({ kind: 'working', reps: 5, sets: 3 });
    expect(last.load.totalKg).toBeCloseTo(200, 6);
  });

  it('uses more warm-up steps for heavier, lower-rep work (no max saved)', () => {
    const count = (reps: number) => buildLadder({ ...base, reps }, kgComp).length;
    expect(count(1)).toBe(8); // bar + 6 warm-ups + work
    expect(count(5)).toBe(6); // bar + 4 + work
    expect(count(10)).toBe(5); // bar + 3 + work
  });

  it('keeps early warm-ups on plain 5 kg jumps', () => {
    const steps = buildLadder({ ...base, sport: 'oly', lift: 'Snatch', targetKg: 91, reps: 1 }, preset('kg'));
    for (const s of steps.filter((x) => x.kind.startsWith('warmup') && x.pct! < 70)) {
      expect(s.load.totalKg % 5).toBeCloseTo(0, 6);
    }
  });

  it('gives the empty bar the reps for the lift', () => {
    expect(buildLadder({ ...base, sport: 'oly', lift: 'Snatch', targetKg: 100 }, kgComp)[0]).toMatchObject({ kind: 'bar', reps: 5 });
    expect(buildLadder({ ...base, targetKg: 100 }, kgComp)[0]).toMatchObject({ kind: 'bar', reps: 8 });
    expect(buildLadder({ ...base, lift: 'Bench Press', targetKg: 100 }, kgComp)[0]).toMatchObject({ kind: 'bar', reps: 10 });
  });

  it('builds opener, 2nd and 3rd attempts in max mode', () => {
    const steps = buildLadder({ ...base, maxAttempt: true, maxKg: 200, targetKg: 205 }, kgComp);
    const attempts = steps.filter((s) => s.kind === 'attempt');
    expect(attempts.map((s) => s.label)).toEqual(['Opener', '2nd Attempt', '3rd Attempt']);
    // 90% and 96% of the current 200 kg max, rounded down to 2.5 kg; the 3rd is the goal.
    expect(attempts.map((s) => s.load.totalKg)).toEqual([180, 190, 205]);
    const topWarmup = steps.filter((s) => s.kind.startsWith('warmup')).at(-1)!;
    expect(topWarmup.load.totalKg).toBeLessThan(attempts[0].load.totalKg);
  });

  it('skips warm-ups when the work is the empty bar', () => {
    const steps = buildLadder({ ...base, targetKg: 20 }, kgComp);
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ kind: 'working', load: { totalKg: 20 } });
  });
});

describe('noticeableDiff', () => {
  it('stays quiet for small kg/lb gaps and speaks up for real ones', () => {
    expect(noticeableDiff(140.61, 140, 'kg')).toBe('~0.5 kg over');
    expect(noticeableDiff(140.81, 140, 'kg')).toBe('~1 kg over');
    expect(noticeableDiff(140.2, 140, 'kg')).toBeNull();
    expect(noticeableDiff(toKg(310.5, 'lb'), toKg(310, 'lb'), 'lb')).toBeNull();
    expect(noticeableDiff(toKg(312, 'lb'), toKg(310, 'lb'), 'lb')).toBe('2 lb over');
  });
});

describe('spokenWeight', () => {
  it('says weights the way lifters do', () => {
    expect(spokenWeight(140.81, 'kg')).toBe('~141 kg');
    expect(spokenWeight(140.81, 'kg', false)).toBe('141 kg');
    expect(spokenWeight(142.5, 'kg')).toBe('142.5 kg');
    expect(spokenWeight(toKg(310, 'lb'), 'lb')).toBe('310 lb');
    expect(spokenWeight(toKg(312.5, 'lb'), 'lb')).toBe('312.5 lb');
    expect(spokenWeight(140, 'lb')).toBe('~309 lb');
  });
});

describe('working set groups', () => {
  it('warms up to the first group, then does each group in order', () => {
    const steps = buildLadder(
      {
        sport: 'oly',
        lift: 'Clean',
        targetKg: 100,
        planUnit: 'kg',
        reps: 2,
        sets: 2,
        maxAttempt: false,
        work: [
          { sets: 2, reps: 2, targetKg: 100 },
          { sets: 3, reps: 1, targetKg: 110 },
        ],
      },
      preset('kg'),
    );
    const working = steps.filter((s) => s.kind === 'working');
    expect(working.map((s) => [s.sets, s.reps, s.load.totalKg])).toEqual([
      [2, 2, 100],
      [3, 1, 110],
    ]);
    const warmups = steps.filter((s) => s.kind !== 'working');
    expect(Math.max(...warmups.map((s) => s.load.totalKg))).toBeLessThan(100);
  });
});
