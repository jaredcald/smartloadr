import { describe, expect, it } from 'vitest';
import { planSession } from '../engine/ladder';
import { fromKg } from '../engine/units';
import { validateLadder } from '../engine/validation';
import { TEST_LIFTERS, toSessionInput } from './lifters';

/** Every session of every test lifter must build a valid, sensible ladder. */
describe.each(TEST_LIFTERS)('$label', (lifter) => {
  it.each(lifter.sessions)('$name', (session) => {
    const input = toSessionInput(lifter, session);
    const { steps } = planSession(input, lifter.settings.equipment);
    const tops = steps.filter((s) => s.kind === 'working' || s.kind === 'attempt');
    const warm = steps.filter((s) => s.kind.startsWith('warmup'));
    const requested = input.maxAttempt ? tops.map((t) => t.targetKg) : input.work!.map((w) => w.targetKg);

    expect(validateLadder(steps, lifter.settings.equipment, requested)).toEqual([]);
    expect(steps[0].kind === 'bar').toBe(session.expect.emptyBar);
    expect(warm.length).toBeGreaterThanOrEqual(session.expect.warmups[0]);
    expect(warm.length).toBeLessThanOrEqual(session.expect.warmups[1]);
    expect(tops.map((t) => Math.round(fromKg(t.load.totalKg, lifter.unit) * 100) / 100)).toEqual(session.expect.tops);

    // Working sets keep exactly the prescribed sets and reps.
    if (!input.maxAttempt) {
      expect(tops.map((t) => [t.sets, t.reps])).toEqual(input.work!.map((w) => [w.sets, w.reps]));
    }
    // Every warm-up stays below the first working load and climbs.
    for (let i = 1; i < warm.length; i++) expect(warm[i].load.totalKg).toBeGreaterThan(warm[i - 1].load.totalKg);
    // Warm-ups only use plates the gym has.
    const owned = new Set(lifter.settings.equipment.plates.filter((p) => p.available).map((p) => `${p.weight}${p.unit}`));
    for (const s of steps) for (const p of s.load.perSide) expect(owned.has(p.id)).toBe(true);
  });

  it('has a max saved for every lift it trains by %', () => {
    for (const s of lifter.sessions) {
      if (s.work?.some((w) => 'percent' in w)) expect(lifter.profile.maxes[s.lift]).toBeDefined();
    }
  });
});
