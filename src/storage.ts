import type { Sport } from './engine/ladder';
import { defaultCollars } from './engine/collars';
import { plateSet } from './engine/defaults';
import { EMPTY_PROFILE, type Profile } from './engine/maxes';
import { type Equipment, type PlateSpec, plateId } from './engine/plates';
import { isProfile, isRun, isSettings } from './dataCheck';
import { DEFAULT_REST, type RestTimes, type Run } from './engine/run';

export interface Settings {
  sport: Sport;
  equipment: Equipment;
  /** Suggested rest lengths. Settings saved before gym mode existed don't have them. */
  rest?: RestTimes;
}

/* ---------- Which lifter's data ---------- */

let active: string | null = null;

/** Every load and save below reads and writes this lifter's data. */
export function setActiveLifter(id: string | null): void {
  active = id;
}

/**
 * Storage key for a lifter's data, e.g. smartloadr.lifter.l1a2b.settings.v1.
 * With no lifter, the shared keys from before lifters existed.
 */
export function keyFor(name: string, lifter: string | null = active): string {
  return lifter ? `smartloadr.lifter.${lifter}.${name}` : `smartloadr.${name}`;
}

/** The kinds of data kept per lifter. */
export const LIFTER_DATA = ['settings.v1', 'profile.v1', 'history.v1', 'run.v1'] as const;

export const restTimes = (s: Settings): RestTimes => ({ ...DEFAULT_REST, ...s.rest });

const KEY = () => keyFor('settings.v1');

export function loadSettings(): Settings | null {
  try {
    const raw = localStorage.getItem(KEY());
    if (!raw) return null;
    const settings = JSON.parse(raw) as Settings;
    // Rebuild the full plate list so plates added in later versions appear (off).
    // Early builds stored pair counts. A plate with any pairs counts as available.
    const saved = new Map(settings.equipment.plates.map((p) => [plateId(p), p as PlateSpec & { pairs?: number }]));
    const on = plateSet([])
      .map(plateId)
      .filter((id) => {
        const p = saved.get(id);
        return p ? (p.available ?? (p.pairs ?? 0) > 0) : false;
      });
    settings.equipment.plates = plateSet(on);
    // Early builds had only an on/off competition-collar switch.
    const eq = settings.equipment as Equipment & { compCollars?: boolean };
    if (!eq.collars) eq.collars = defaultCollars(eq.compCollars ? 'comp' : 'none');
    delete eq.compCollars;
    return settings;
  } catch {
    return null;
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(KEY(), JSON.stringify(settings));
}

const PROFILE_KEY = () => keyFor('profile.v1');

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY());
    return raw ? { ...EMPTY_PROFILE, ...(JSON.parse(raw) as Profile) } : EMPTY_PROFILE;
  } catch {
    return EMPTY_PROFILE;
  }
}

/** True once the lifter has saved a profile (and so chosen a discipline there). */
export function hasSavedProfile(): boolean {
  try {
    return localStorage.getItem(PROFILE_KEY()) !== null;
  } catch {
    return false;
  }
}

export function saveProfile(profile: Profile): void {
  localStorage.setItem(PROFILE_KEY(), JSON.stringify(profile));
}

/* ---------- Workout in progress ---------- */

const RUN_KEY = () => keyFor('run.v1');

/** The workout in progress, saved on every tap so it survives a reload or a locked phone. */
export function loadRun(): Run | null {
  try {
    const raw = localStorage.getItem(RUN_KEY());
    return raw ? (JSON.parse(raw) as Run) : null;
  } catch {
    return null;
  }
}

export function saveRun(run: Run | null): void {
  if (run) localStorage.setItem(RUN_KEY(), JSON.stringify(run));
  else localStorage.removeItem(RUN_KEY());
}

/* ---------- History ---------- */

const HISTORY_KEY = () => keyFor('history.v1');

/** Finished workouts, newest first. */
export function loadHistory(): Run[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY());
    // Skips any workout that's damaged, so one bad entry can't break History.
    const saved: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(saved) ? saved.filter(isRun) : [];
  } catch {
    return [];
  }
}

export function saveHistory(history: Run[]): void {
  localStorage.setItem(HISTORY_KEY(), JSON.stringify(history));
}

/** Adds a finished workout to the front of the history (replacing one with the same id). */
export function addToHistory(run: Run): Run[] {
  const history = [run, ...loadHistory().filter((r) => r.id !== run.id)];
  saveHistory(history);
  return history;
}

/* ---------- Backup ---------- */

export interface Backup {
  app: 'smartloadr';
  version: 1;
  exportedAt: string;
  settings: Settings | null;
  profile: Profile | null;
  history: Run[];
}

export function makeBackup(now: Date): Backup {
  return {
    app: 'smartloadr',
    version: 1,
    exportedAt: now.toISOString(),
    settings: loadSettings(),
    profile: hasSavedProfile() ? loadProfile() : null,
    history: loadHistory(),
  };
}

/** Checks a backup file's contents. Returns a reason when the file can't be used. */
export function checkBackup(data: unknown): { ok: true; backup: Backup } | { ok: false; reason: string } {
  const b = data as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== 'smartloadr') return { ok: false, reason: "That file isn't a SmartLoadr backup." };
  if (b.version !== 1) return { ok: false, reason: 'That backup is from a newer version of SmartLoadr.' };
  const damaged = { ok: false as const, reason: 'That backup is damaged.' };
  if (!Array.isArray(b.history) || !b.history.every(isRun)) return damaged;
  if (b.settings != null && !isSettings(b.settings)) return damaged;
  if (b.profile != null && !isProfile(b.profile)) return damaged;
  return { ok: true, backup: b as Backup };
}

/** Replaces setup, profile and history with the backup's. The workout in progress is left alone. */
export function restoreBackup(b: Backup): void {
  if (b.settings) saveSettings(b.settings);
  if (b.profile) saveProfile(b.profile);
  else localStorage.removeItem(PROFILE_KEY());
  saveHistory(b.history);
}
