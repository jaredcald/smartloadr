import type { Collars } from './collars';
import { bestConfig } from './plateSolver';
import { type Unit, toKg } from './units';

export interface PlateSpec {
  weight: number;
  unit: Unit;
  /** Whether the gym has this plate. */
  available: boolean;
  /** Matched pairs on hand. Leave it out when the gym has plenty. */
  pairs?: number;
  /** Real thickness, for checking the sleeve fit. The drawing never uses this. */
  thicknessMm?: number;
  diameterMm?: number;
}

export interface Equipment {
  barWeight: number;
  barUnit: Unit;
  collars: Collars;
  plates: PlateSpec[];
  /** Usable sleeve length, shoulder to end. Unknown means fit can't be verified. */
  sleeveMm?: number;
  /** Width one collar takes on the sleeve. */
  collarMm?: number;
  /** Leave spring, clamp and lever collars out of totals. Competition collars always count. */
  ignoreLightCollars?: boolean;
  /** Count the collars on empty-bar technique work too (off: the bar goes up bare). */
  collarsOnEmptyBar?: boolean;
}

export interface Plate {
  id: string;
  weight: number;
  unit: Unit;
  kg: number;
}

export interface Load {
  /** Plates on one side, loaded in this order (heaviest first, innermost). */
  perSide: Plate[];
  totalKg: number;
}

export function plateId(p: { weight: number; unit: Unit }): string {
  return `${p.weight}${p.unit}`;
}

/** Weight of both collars together. */
export function collarsKg(collars: Collars): number {
  return collars.type === 'none' ? 0 : 2 * toKg(collars.weight, collars.unit);
}

/** The bar alone: an empty bar carries no collars. */
export function barKg(eq: Equipment): number {
  return toKg(eq.barWeight, eq.barUnit);
}

/**
 * The weight both collars add to the total. Light collars can be left out of
 * the total. Competition collars always count.
 */
export function countedCollarsKg(eq: Equipment): number {
  if (eq.ignoreLightCollars && eq.collars.type !== 'comp') return 0;
  return collarsKg(eq.collars);
}

/** Bar plus both collars, as loaded whenever there are plates on. */
export function fixedKg(eq: Equipment): number {
  return toKg(eq.barWeight, eq.barUnit) + countedCollarsKg(eq);
}

/** Empty-bar technique work: bare unless the lifter chose to keep collars on. */
export function emptyBarKg(eq: Equipment): number {
  return barKg(eq) + (eq.collarsOnEmptyBar ? countedCollarsKg(eq) : 0);
}

/**
 * Closest load to targetKg with the plates owned, fewest plate changes from
 * `previous` (plates come off from the outside in), then fewest plates.
 */
export function solveLoad(targetKg: number, eq: Equipment, previous: Plate[] = []): Load {
  const cfg = bestConfig(targetKg, eq, previous);
  return { perSide: cfg.plates, totalKg: cfg.totalKg };
}
