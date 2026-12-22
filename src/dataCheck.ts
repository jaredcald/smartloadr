/*
 * Shape checks for data that comes from a backup file or from storage. A file
 * edited by hand or damaged in transit can hold anything, and one bad workout
 * would otherwise break the History screen. These check the fields the
 * screens read, and leave room for fields added in later versions.
 */
import type { MaxEntry, Profile } from './engine/maxes';
import type { Equipment } from './engine/plates';
import type { Run } from './engine/run';
import type { Settings } from './storage';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isUnit = (v: unknown) => v === 'kg' || v === 'lb';
const optional = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v);
const isArrayOf = (v: unknown, check: (item: unknown) => boolean) => Array.isArray(v) && v.every(check);

const STATUSES = new Set(['todo', 'done', 'missed', 'skipped']);

function isPlate(v: unknown): boolean {
  return isObj(v) && isNum(v.weight) && isUnit(v.unit);
}

export function isEquipment(v: unknown): v is Equipment {
  return (
    isObj(v) &&
    isNum(v.barWeight) &&
    isUnit(v.barUnit) &&
    isArrayOf(v.plates, isPlate) &&
    // Settings from early builds have no collars. loadSettings fills them in.
    optional(v.collars, (c) => isObj(c) && typeof c.type === 'string')
  );
}

function isStep(v: unknown): boolean {
  return (
    isObj(v) &&
    typeof v.kind === 'string' &&
    typeof v.label === 'string' &&
    isNum(v.targetKg) &&
    isNum(v.reps) &&
    isNum(v.sets) &&
    isObj(v.load) &&
    isNum(v.load.totalKg) &&
    isArrayOf(v.load.perSide, isPlate)
  );
}

function isExercise(v: unknown): boolean {
  return isObj(v) && typeof v.lift === 'string' && isUnit(v.unit);
}

/** A finished or in-progress workout. */
export function isRun(v: unknown): v is Run {
  if (!isObj(v) || typeof v.id !== 'string' || !isNum(v.startedAt) || !optional(v.finishedAt, isNum)) return false;
  if (!isObj(v.equipment) || !isArrayOf(v.exercises, isExercise)) return false;
  const exerciseCount = (v.exercises as unknown[]).length;
  return isArrayOf(
    v.sets,
    (s) =>
      isObj(s) &&
      Number.isInteger(s.ex) &&
      (s.ex as number) >= 0 &&
      (s.ex as number) < exerciseCount &&
      isNum(s.setNo) &&
      isNum(s.setsTotal) &&
      typeof s.status === 'string' &&
      STATUSES.has(s.status) &&
      isStep(s.step),
  );
}

export function isSettings(v: unknown): v is Settings {
  return isObj(v) && (v.sport === 'pl' || v.sport === 'oly') && isEquipment(v.equipment);
}

function isMax(v: unknown): v is MaxEntry {
  return isObj(v) && isNum(v.weight) && isUnit(v.unit) && optional(v.date, (d) => typeof d === 'string');
}

export function isProfile(v: unknown): v is Profile {
  if (!isObj(v) || !isObj(v.maxes) || !Object.values(v.maxes).every(isMax)) return false;
  const about = v.about;
  return optional(
    about,
    (a) =>
      isObj(a) &&
      optional(a.name, (n) => typeof n === 'string') &&
      optional(a.age, isNum) &&
      optional(a.bodyweight, isNum) &&
      optional(a.unit, isUnit),
  );
}
