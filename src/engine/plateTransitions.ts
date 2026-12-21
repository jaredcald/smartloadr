import type { Plate } from './plates';

/**
 * What changes on each side between two loads. Plates are listed innermost
 * first, so only the outer plates past the shared inner run have to move: a
 * plate behind another can't come off without the outer one coming off first.
 */
export interface Change {
  /** In the order they come off: outermost first. */
  removed: Plate[];
  /** In the order they go on: innermost first. */
  added: Plate[];
}

export function plateChange(prev: Plate[], next: Plate[]): Change {
  let shared = 0;
  while (shared < prev.length && shared < next.length && prev[shared].id === next[shared].id) shared++;
  return { removed: prev.slice(shared).reverse(), added: next.slice(shared) };
}

/** Plate moves on BOTH sides. */
export function totalPlateChanges(c: Change): number {
  return 2 * (c.removed.length + c.added.length);
}

/** Configurable UX weights: taking plates off costs a little more, so loads build on what's there. */
export const TRANSITION_COST = { removed: 1.25, added: 1 };

export function transitionCost(c: Change): number {
  return c.removed.length * TRANSITION_COST.removed + c.added.length * TRANSITION_COST.added;
}

function list(plates: Plate[]): string {
  const mixed = new Set(plates.map((p) => p.unit)).size > 1;
  if (mixed) return plates.map((p) => `${p.weight} ${p.unit}`).join(' + ');
  const names = plates.map((p) => String(p.weight));
  const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `${joined} ${plates[0].unit}`;
}

/**
 * Short loading instruction, e.g. "Add 5 kg per side" or
 * "Remove 10 and 5 kg, then add 15 and 10 kg per side". Null when nothing moves.
 */
export function changeText(c: Change): string | null {
  if (!c.removed.length && !c.added.length) return null;
  if (!c.added.length) return `Remove ${list(c.removed)} per side`;
  if (!c.removed.length) return `Add ${list(c.added)} per side`;
  return `Remove ${list(c.removed)}, then add ${list(c.added)} per side`;
}
