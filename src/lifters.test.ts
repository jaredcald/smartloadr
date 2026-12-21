import { beforeEach, describe, expect, it } from 'vitest';
import {
  addLifter,
  canAddLifter,
  checkPin,
  hashPin,
  loadLifters,
  migrateSingleUser,
  removeLifter,
  summarizeLifter,
  updateLifter,
} from './lifters';
import { finish, startRun } from './engine/run';
import { addToHistory, keyFor, loadProfile, loadSettings, saveProfile, saveSettings, setActiveLifter } from './storage';
import { OLYMPIC_LIFTER, POWERLIFTER } from './testing/lifters';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, String(v));
  removeItem = (k: string) => void this.data.delete(k);
  keys = () => [...this.data.keys()];
}
let store: MemoryStorage;
beforeEach(() => {
  store = new MemoryStorage();
  (globalThis as { localStorage?: unknown }).localStorage = store;
  setActiveLifter(null);
});

describe('lifters', () => {
  it('keeps each lifter’s setup and profile apart', () => {
    addLifter({ id: 'a', name: 'Alex', createdAt: 1 });
    addLifter({ id: 'b', name: 'Bea', createdAt: 2 });
    setActiveLifter('a');
    saveSettings(POWERLIFTER.settings);
    saveProfile(POWERLIFTER.profile);
    setActiveLifter('b');
    saveSettings(OLYMPIC_LIFTER.settings);
    saveProfile(OLYMPIC_LIFTER.profile);

    setActiveLifter('a');
    expect(loadSettings()?.sport).toBe('pl');
    expect(loadProfile().maxes.Squat?.weight).toBe(365);
    setActiveLifter('b');
    expect(loadSettings()?.sport).toBe('oly');
    expect(loadProfile().maxes.Squat).toBeUndefined();
  });

  it('summarises a lifter without switching to them', () => {
    addLifter({ id: 'a', name: 'Alex', createdAt: 1 });
    setActiveLifter('a');
    saveSettings(POWERLIFTER.settings);
    const input = { sport: 'pl' as const, lift: 'Squat', targetKg: 100, planUnit: 'lb' as const, reps: 5, sets: 1, maxAttempt: false };
    addToHistory(finish(startRun([input], POWERLIFTER.settings.equipment, 10), 20));
    setActiveLifter(null);
    expect(summarizeLifter('a')).toEqual({ sport: 'pl', lastWorkout: 20, workouts: 1, inProgress: false });
  });

  it('renames and removes, deleting the removed lifter’s data', () => {
    addLifter({ id: 'a', name: 'Alex', createdAt: 1 });
    setActiveLifter('a');
    saveSettings(POWERLIFTER.settings);
    expect(updateLifter('a', { name: 'Alexis' })[0].name).toBe('Alexis');
    removeLifter('a');
    expect(loadLifters()).toEqual([]);
    expect(store.keys().filter((k) => k.includes('.lifter.a.'))).toEqual([]);
  });

  it('turns data saved before lifters existed into the first lifter', () => {
    saveSettings(POWERLIFTER.settings); // no lifter active: the old shared keys
    saveProfile(POWERLIFTER.profile);
    const [first] = migrateSingleUser(5);
    expect(first.name).toBe('Test Powerlifter');
    expect(localStorage.getItem(keyFor('settings.v1', null))).toBeNull();
    setActiveLifter(first.id);
    expect(loadSettings()?.equipment.barWeight).toBe(45);
    expect(loadProfile().maxes.Deadlift?.weight).toBe(455);
    // Runs once only.
    expect(migrateSingleUser(6)).toHaveLength(1);
  });

  it('allows one lifter only, keeping extra lifters saved before the limit', () => {
    expect(canAddLifter([])).toBe(true);
    const one = addLifter({ id: 'a', name: 'Alex', createdAt: 1 });
    expect(canAddLifter(one)).toBe(false);
    const two = addLifter({ id: 'b', name: 'Bea', createdAt: 2 }); // saved by an older version
    expect(two).toHaveLength(2);
    expect(canAddLifter(two)).toBe(false);
  });

  it('does nothing on a fresh phone', () => {
    expect(migrateSingleUser(1)).toEqual([]);
  });

  it('checks a PIN against its hash, per lifter', async () => {
    const pinHash = await hashPin('a', '1234');
    const lifter = { id: 'a', name: 'Alex', createdAt: 1, pinHash };
    expect(await checkPin(lifter, '1234')).toBe(true);
    expect(await checkPin(lifter, '4321')).toBe(false);
    expect(await hashPin('b', '1234')).not.toBe(pinHash);
    expect(await checkPin({ id: 'c', name: 'No PIN', createdAt: 1 }, '')).toBe(true);
  });
});
