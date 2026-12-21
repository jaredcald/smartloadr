import { type Unit, toKg } from './units';

/** The lifter's best for one lift. */
export interface MaxEntry {
  weight: number;
  unit: Unit;
  /** Day it was lifted, YYYY-MM-DD. Older entries have one. New ones don't ask for it. */
  date?: string;
}

/**
 * About the lifter. Stored now so warm-ups can take it into account later
 * (for example, jumps based on bodyweight). Nothing uses it yet.
 */
export interface About {
  name: string;
  /** Years; 0 when not given. */
  age: number;
  /** Bodyweight; 0 when not given. */
  bodyweight: number;
  unit: Unit;
}

export interface Profile {
  about?: About;
  /** Keyed by lift name, e.g. "Squat", "Clean & Jerk", or a custom lift. */
  maxes: Record<string, MaxEntry>;
}

export const EMPTY_PROFILE: Profile = { maxes: {} };

/** Local calendar date as YYYY-MM-DD. */
export function isoDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The same calendar day one year before `today`. */
export function oneYearBefore(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  // Feb 29 becomes Feb 28 in a non-leap year.
  const date = new Date(y - 1, m - 1, d);
  if (date.getMonth() !== m - 1) date.setDate(0);
  return isoDay(date);
}

/** True if `date` falls within the 12 months up to and including `today`. */
export function withinLastYear(date: string, today: string): boolean {
  return date >= oneYearBefore(today) && date <= today;
}

export function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * The saved max for exactly this lift, in kg. No borrowing between lifts: a
 * Clean max is not a Clean & Jerk max, a Front Squat max is not a Back Squat max.
 */
export function maxKgFor(profile: Profile, lift: string): number | undefined {
  const m = profile.maxes[lift.trim()];
  return m && m.weight > 0 ? toKg(m.weight, m.unit) : undefined;
}
