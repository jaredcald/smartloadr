import type { Sport } from './ladder';
import type { Plate } from './plates';

export interface PlateLook {
  color: string;
  /** Text colour that reads on `color`. */
  ink: string;
  /** Outline colour: light for black plates so they show on the dark background. */
  edge: string;
  diameterMm: number;
  thicknessMm: number;
}

const RED = '#D7192D';
const BLUE = '#1F57B8';
const YELLOW = '#F2C230';
const GREEN = '#2E9E4F';
const WHITE = '#F4F4F4';
const CHROME = '#B8BCC2';
const BLACK = '#3A3A3A';
const STEEL = '#7E858D';
const LIGHT = new Set([YELLOW, WHITE, CHROME]);

/** Standard competition colours for kg plates. */
const KG: Record<number, [string, number, number]> = {
  // weight: [colour, diameter, steel thickness]
  25: [RED, 450, 27],
  20: [BLUE, 450, 23],
  15: [YELLOW, 450, 21],
  10: [GREEN, 450, 21],
  5: [WHITE, 228, 19],
  2.5: [RED, 190, 16],
  2: [BLUE, 175, 15],
  1.5: [YELLOW, 160, 14],
  1.25: [CHROME, 160, 12],
  1: [GREEN, 150, 12],
  0.5: [WHITE, 135, 9],
};

/** Bumper thickness, used for kg plates of 10 kg and up in Olympic mode. */
const BUMPER_MM: Record<number, number> = { 25: 66, 20: 53, 15: 41, 10: 32 };

/**
 * lb plates are usually black. The big ones are coloured by size so they're easy
 * to tell apart. Small plates get neutral colours so none matches a big plate.
 */
const LB: Record<number, [string, number, number]> = {
  55: [RED, 450, 45],
  45: [BLUE, 450, 38],
  35: [YELLOW, 450, 33],
  25: [GREEN, 450, 28],
  10: [WHITE, 250, 22],
  5: [BLACK, 210, 18],
  2.5: [CHROME, 160, 14],
  1.25: [STEEL, 130, 10],
};

export function plateLook(plate: Plate, sport: Sport): PlateLook {
  const table = plate.unit === 'kg' ? KG : LB;
  const [color, diameterMm, steel] = table[plate.weight] ?? [CHROME, 200, 15];
  const bumper = plate.unit === 'kg' && sport === 'oly' ? BUMPER_MM[plate.weight] : undefined;
  return {
    color,
    ink: LIGHT.has(color) ? '#111' : '#fff',
    edge: color === BLACK ? '#bbb' : '#000',
    diameterMm: bumper ? 450 : diameterMm,
    thicknessMm: bumper ?? drawnThickness(steel),
  };
}

/**
 * Plates keep their real thickness order. The thinnest change plates (19 mm and
 * under) are drawn a touch thicker so their number fits on the plate.
 */
function drawnThickness(mm: number): number {
  return mm <= 19 ? 11 + mm / 2 : mm;
}
