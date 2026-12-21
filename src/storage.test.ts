import { beforeEach, describe, expect, it } from 'vitest';
import { finish, mark, startRun } from './engine/run';
import {
  addToHistory,
  checkBackup,
  loadHistory,
  loadProfile,
  loadRun,
  loadSettings,
  makeBackup,
  restoreBackup,
  saveProfile,
  saveRun,
  saveSettings,
} from './storage';
import { POWERLIFTER } from './testing/lifters';

/** A minimal in-memory localStorage for the tests. */
class MemoryStorage {
  private data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, String(v));
  removeItem = (k: string) => void this.data.delete(k);
  clear = () => this.data.clear();
}
beforeEach(() => {
  (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
});

const input = {
  sport: 'pl' as const,
  lift: 'Squat',
  targetKg: 140,
  planUnit: 'lb' as const,
  reps: 5,
  sets: 3,
  maxAttempt: false,
};

describe('workout in progress', () => {
  it('saves and loads the run exactly, and clears it', () => {
    const run = mark(startRun([input], POWERLIFTER.settings.equipment, 0), 'done', 1000);
    saveRun(run);
    expect(loadRun()).toEqual(JSON.parse(JSON.stringify(run)));
    saveRun(null);
    expect(loadRun()).toBeNull();
  });
});

describe('history and backup', () => {
  it('keeps finished workouts newest first', () => {
    const a = finish(startRun([input], POWERLIFTER.settings.equipment, 1), 2);
    const b = finish(startRun([input], POWERLIFTER.settings.equipment, 3), 4);
    addToHistory(a);
    addToHistory(b);
    expect(loadHistory().map((r) => r.id)).toEqual([b.id, a.id]);
  });

  it('round-trips setup, profile and history through a backup', () => {
    saveSettings(POWERLIFTER.settings);
    saveProfile(POWERLIFTER.profile);
    addToHistory(finish(startRun([input], POWERLIFTER.settings.equipment, 1), 2));
    const backup = JSON.parse(JSON.stringify(makeBackup(new Date(0))));

    (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
    const checked = checkBackup(backup);
    expect(checked.ok).toBe(true);
    if (checked.ok) restoreBackup(checked.backup);
    expect(loadSettings()?.equipment.barWeight).toBe(45);
    expect(loadProfile().maxes.Squat).toEqual({ weight: 365, unit: 'lb' });
    expect(loadHistory()).toHaveLength(1);
  });

  it('refuses files that are not SmartLoadr backups', () => {
    expect(checkBackup({ hello: 1 })).toEqual({ ok: false, reason: "That file isn't a SmartLoadr backup." });
    expect(checkBackup({ app: 'smartloadr', version: 2, history: [] }).ok).toBe(false);
    expect(checkBackup({ app: 'smartloadr', version: 1, history: 'x' }).ok).toBe(false);
    expect(checkBackup(null).ok).toBe(false);
  });
});
