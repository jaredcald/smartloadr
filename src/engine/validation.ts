import type { Step } from './ladder';
import { type Equipment, barKg, plateId } from './plates';

const EPS = 1e-6;

/**
 * Checks a finished ladder after rounding and optimisation. Returns the
 * problems found. An empty list means the ladder is valid.
 */
export function validateLadder(steps: Step[], eq: Equipment, requestedTops: number[]): string[] {
  const issues: string[] = [];
  const warm = steps.filter((s) => s.kind !== 'working' && s.kind !== 'attempt');
  const tops = steps.filter((s) => s.kind === 'working' || s.kind === 'attempt');
  const firstTop = tops[0]?.load.totalKg ?? Infinity;

  for (let i = 1; i < warm.length; i++) {
    if (warm[i].load.totalKg <= warm[i - 1].load.totalKg + EPS) issues.push(`Warm-up ${i + 1} doesn't go up`);
  }
  for (const s of warm) {
    if (s.load.totalKg >= firstTop - EPS) issues.push(`Warm-up at ${s.load.totalKg} kg isn't below the work`);
  }
  for (const s of steps) {
    if (s.load.totalKg < barKg(eq) - EPS) issues.push('Load below the bar');
    if (s.load.perSide.some((p) => p.kg <= 0)) issues.push('Negative or empty plate');
    // Inventory: each side uses one of every matched pair.
    const used = new Map<string, number>();
    for (const p of s.load.perSide) used.set(p.id, (used.get(p.id) ?? 0) + 1);
    for (const spec of eq.plates) {
      const n = used.get(plateId(spec)) ?? 0;
      if (n && !spec.available) issues.push(`${plateId(spec)} isn't available`);
      if (spec.pairs !== undefined && n > spec.pairs) issues.push(`More ${plateId(spec)} than the ${spec.pairs} pairs on hand`);
    }
  }
  tops.forEach((t, i) => {
    if (requestedTops[i] !== undefined && Math.abs(t.targetKg - requestedTops[i]) > EPS) {
      issues.push(`Working weight ${i + 1} was changed`);
    }
  });
  return issues;
}
