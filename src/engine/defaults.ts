import { defaultCollars } from './collars';
import type { Sport } from './ladder';
import { type Equipment, type PlateSpec, plateId } from './plates';

export const LB_PLATES = [55, 45, 35, 25, 10, 5, 2.5, 1.25];
export const KG_PLATES = [25, 20, 15, 10, 5, 2.5, 2, 1.5, 1.25, 1, 0.5];

/** Every standard plate. The listed ones are marked available. */
export function plateSet(available: string[]): PlateSpec[] {
  return [
    ...LB_PLATES.map((weight) => ({ weight, unit: 'lb' as const })),
    ...KG_PLATES.map((weight) => ({ weight, unit: 'kg' as const })),
  ].map((p) => ({ ...p, available: available.includes(plateId(p)) }));
}

const ALL_KG = KG_PLATES.map((w) => `${w}kg`);

export interface Preset {
  id: string;
  label: string;
  equipment: Equipment;
}

/** Starting points: a bar and plate set. Collars are chosen separately. */
export const PRESETS: Preset[] = [
  {
    id: 'lb',
    label: 'Pounds (lb)',
    equipment: {
      barWeight: 45,
      barUnit: 'lb',
      collars: defaultCollars('none'),
      plates: plateSet(['45lb', '35lb', '25lb', '10lb', '5lb', '2.5lb']),
    },
  },
  {
    id: 'kg',
    label: 'Kilos (kg)',
    equipment: {
      barWeight: 20,
      barUnit: 'kg',
      collars: defaultCollars('none'),
      plates: plateSet(ALL_KG),
    },
  },
];

export const DEFAULT_PRESET: Record<Sport, string> = { pl: 'lb', oly: 'kg' };

export const LIFTS: Record<Sport, string[]> = {
  pl: ['Squat', 'Bench Press', 'Deadlift'],
  oly: ['Snatch', 'Clean & Jerk', 'Clean', 'Jerk', 'Front Squat', 'Back Squat'],
};

/** Every standard lift from both sports, in alphabetical order. */
export const ALL_LIFTS: string[] = [...LIFTS.pl, ...LIFTS.oly].sort((a, b) => a.localeCompare(b));

/** The sport a standard lift belongs to; `fallback` for a custom lift. */
export function sportOfLift(lift: string, fallback: Sport): Sport {
  if (LIFTS.oly.includes(lift)) return 'oly';
  if (LIFTS.pl.includes(lift)) return 'pl';
  return fallback;
}

export const SPORT_NAMES: Record<Sport, string> = { pl: 'Powerlifting', oly: 'Olympic Lifting' };
