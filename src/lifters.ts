/*
 * Lifters on this phone. Each has their own setup, profile, history and
 * workout in progress (see keyFor in storage.ts). There's no server: the
 * optional PIN only keeps others on the same phone from opening a profile
 * by accident. It isn't security.
 */
import type { Sport } from './engine/ladder';
import type { Run } from './engine/run';
import { LIFTER_DATA, type Settings, keyFor } from './storage';

export interface Lifter {
  id: string;
  name: string;
  /** SHA-256 of the PIN, when one is set. */
  pinHash?: string;
  createdAt: number;
}

const LIST_KEY = 'smartloadr.lifters.v1';

/**
 * SmartLoadr is a one-lifter app. Phones set up while it allowed several
 * keep them all, but they can't add more.
 */
export const MAX_LIFTERS = 1;

export function canAddLifter(lifters: Lifter[]): boolean {
  return lifters.length < MAX_LIFTERS;
}

export function loadLifters(): Lifter[] {
  try {
    const raw = localStorage.getItem(LIST_KEY);
    return raw ? (JSON.parse(raw) as Lifter[]) : [];
  } catch {
    return [];
  }
}

function saveLifters(lifters: Lifter[]): void {
  localStorage.setItem(LIST_KEY, JSON.stringify(lifters));
}

export function newLifterId(now: number): string {
  return `l${now.toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;
}

export function addLifter(lifter: Lifter): Lifter[] {
  const list = [...loadLifters().filter((l) => l.id !== lifter.id), lifter];
  saveLifters(list);
  return list;
}

export function updateLifter(id: string, patch: Partial<Omit<Lifter, 'id'>>): Lifter[] {
  const list = loadLifters().map((l) => (l.id === id ? { ...l, ...patch } : l));
  saveLifters(list);
  return list;
}

/** Deletes a lifter and everything saved for them. */
export function removeLifter(id: string): Lifter[] {
  for (const name of LIFTER_DATA) localStorage.removeItem(keyFor(name, id));
  const list = loadLifters().filter((l) => l.id !== id);
  saveLifters(list);
  return list;
}

/**
 * Before lifters existed, one person's data was saved under shared keys.
 * That becomes the first lifter, named from their profile, so nothing is lost.
 */
export function migrateSingleUser(now: number): Lifter[] {
  const list = loadLifters();
  if (list.length > 0) return list;
  const had = LIFTER_DATA.filter((name) => localStorage.getItem(keyFor(name, null)) !== null);
  if (!had.includes('settings.v1')) return list;
  const id = newLifterId(now);
  for (const name of had) {
    localStorage.setItem(keyFor(name, id), localStorage.getItem(keyFor(name, null))!);
    localStorage.removeItem(keyFor(name, null));
  }
  let name = '';
  try {
    name = JSON.parse(localStorage.getItem(keyFor('profile.v1', id)) ?? '{}').about?.name ?? '';
  } catch {
    // Unreadable profile: fall back to a plain name.
  }
  return addLifter({ id, name: name.trim() || 'Lifter 1', createdAt: now });
}

export async function hashPin(lifterId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`smartloadr:${lifterId}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkPin(lifter: Lifter, pin: string): Promise<boolean> {
  return !lifter.pinHash || (await hashPin(lifter.id, pin)) === lifter.pinHash;
}

/** What the picker shows under a name: discipline, last workout, workout in progress. */
export interface LifterSummary {
  sport?: Sport;
  lastWorkout?: number;
  workouts: number;
  inProgress: boolean;
}

export function summarizeLifter(id: string): LifterSummary {
  const read = <T,>(name: string): T | null => {
    try {
      const raw = localStorage.getItem(keyFor(name, id));
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  };
  const settings = read<Settings>('settings.v1');
  const history = read<Run[]>('history.v1') ?? [];
  const run = read<Run>('run.v1');
  return {
    ...(settings ? { sport: settings.sport } : {}),
    ...(history[0] ? { lastWorkout: history[0].finishedAt ?? history[0].startedAt } : {}),
    workouts: history.length,
    inProgress: run !== null && !run.finishedAt,
  };
}
