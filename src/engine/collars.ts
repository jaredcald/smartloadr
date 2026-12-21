import type { Unit } from './units';

export type CollarType = 'none' | 'spring' | 'clamp' | 'lever' | 'comp' | 'custom';

/** The collars on the bar. `weight` is for one collar. The bar always takes two. */
export interface Collars {
  type: CollarType;
  weight: number;
  unit: Unit;
}

export interface CollarInfo {
  type: CollarType;
  name: string;
  /** Fits on a small tile. */
  short: string;
  note: string;
  /** Typical weight of one collar. Brands vary; "Other" takes an exact weight. */
  weight: number;
  unit: Unit;
  editable: boolean;
  /** Side view on the bar, in mm; `width` is how far the loader art reaches from the plate. */
  look: { width: number; height: number; color: string; edge: string; stripe?: string };
}

export const COLLAR_TYPES: CollarInfo[] = [
  {
    type: 'none',
    name: 'No Collars',
    short: 'None',
    note: '',
    weight: 0,
    unit: 'kg',
    editable: false,
    look: { width: 0, height: 0, color: '', edge: '' },
  },
  {
    type: 'spring',
    name: 'Spring Clips',
    short: 'Spring',
    note: 'Wire squeeze clips',
    weight: 0.1,
    unit: 'kg',
    editable: false,
    look: { width: 63, height: 80, color: '#C9CDD2', edge: '#555' },
  },
  {
    type: 'clamp',
    name: 'Plastic Clamps',
    short: 'Clamp',
    note: 'Snap-shut lock clamps',
    weight: 0.15,
    unit: 'kg',
    editable: false,
    look: { width: 69, height: 90, color: '#2A2A2A', edge: '#bbb' },
  },
  {
    type: 'lever',
    name: 'Metal Lever Collars',
    short: 'Lever',
    note: 'Aluminium quick-release',
    weight: 0.5,
    unit: 'kg',
    editable: false,
    look: { width: 75, height: 100, color: '#9AA0A6', edge: '#000' },
  },
  {
    type: 'comp',
    name: 'Competition Collars',
    short: 'Competition',
    note: 'Screw-lock, as used at meets',
    weight: 2.5,
    unit: 'kg',
    editable: false,
    look: { width: 106, height: 124, color: '#8F959C', edge: '#000', stripe: '#D7192D' },
  },
  {
    type: 'custom',
    name: 'Other',
    short: 'Other',
    note: 'Enter the weight of one collar',
    weight: 0,
    unit: 'kg',
    editable: true,
    look: { width: 75, height: 90, color: '#9AA0A6', edge: '#000' },
  },
];

export function collarInfo(type: CollarType): CollarInfo {
  return COLLAR_TYPES.find((c) => c.type === type) ?? COLLAR_TYPES[0];
}

export function defaultCollars(type: CollarType): Collars {
  const info = collarInfo(type);
  return { type, weight: info.weight, unit: info.unit };
}
