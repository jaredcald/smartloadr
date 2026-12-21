export type Unit = 'kg' | 'lb';

/** Exact international definition. */
export const LB_TO_KG = 0.45359237;

export function toKg(weight: number, unit: Unit): number {
  return unit === 'kg' ? weight : weight * LB_TO_KG;
}

export function fromKg(kg: number, unit: Unit): number {
  return unit === 'kg' ? kg : kg / LB_TO_KG;
}

export function otherUnit(unit: Unit): Unit {
  return unit === 'kg' ? 'lb' : 'kg';
}

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/** kg to 2 decimals (139.98), lb to 1 decimal (308.6), trailing zeros dropped. */
export function formatNumber(kg: number, unit: Unit): string {
  return String(roundTo(fromKg(kg, unit), unit === 'kg' ? 2 : 1));
}

export function formatWeight(kg: number, unit: Unit): string {
  return `${formatNumber(kg, unit)} ${unit}`;
}

/** "0.61 kg over", or null when the difference rounds to zero. */
export function formatDiff(actualKg: number, targetKg: number, unit: Unit): string | null {
  const diff = fromKg(actualKg - targetKg, unit);
  const abs = roundTo(Math.abs(diff), 2);
  if (abs < 0.01) return null;
  return `${abs} ${unit} ${diff < 0 ? 'under' : 'over'}`;
}

/** Smallest gap worth telling a lifter about: half a kilo, or a pound. */
export const NOTICEABLE: Record<Unit, number> = { kg: 0.5, lb: 1 };

/** Like formatDiff, but only when the gap is big enough to feel on the bar. */
export function noticeableDiff(actualKg: number, targetKg: number, unit: Unit): string | null {
  const gap = Math.abs(fromKg(actualKg - targetKg, unit));
  if (gap + 1e-9 < NOTICEABLE[unit]) return null;
  const half = Math.round(gap * 2) / 2;
  const exact = Math.abs(gap - half) < 0.02;
  return `${exact ? '' : '~'}${half} ${unit} ${actualKg < targetKg ? 'under' : 'over'}`;
}

/**
 * How a lifter would say a weight. Real plate steps like 142.5 kg stay as they
 * are. A weight in between, such as 140.81 kg, rounds to the whole number and
 * is marked approximate.
 */
export function spoken(kg: number, unit: Unit): { value: number; approx: boolean } {
  const v = fromKg(kg, unit);
  const half = Math.round(v * 2) / 2;
  if (Math.abs(v - half) < 0.02) return { value: half, approx: false };
  return { value: Math.round(v), approx: true };
}

/** "141 kg", or "~141 kg" when rounded. */
export function spokenWeight(kg: number, unit: Unit, mark = true): string {
  const { value, approx } = spoken(kg, unit);
  return `${approx && mark ? '~' : ''}${value} ${unit}`;
}
