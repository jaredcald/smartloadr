import type { CollarType } from '../engine/collars';

/**
 * Collar artwork in public/collars: `selection/` for the Setup tiles and
 * `loader/` for the side view on the bar. Kept as separate files so each
 * drawing's gradient ids stay isolated.
 */
const FILE: Record<CollarType, string> = {
  none: 'none',
  spring: 'spring',
  clamp: 'clamp',
  lever: 'lever',
  comp: 'competition',
  custom: 'lever',
};

export const collarArt = (view: 'selection' | 'loader', type: CollarType) =>
  `${import.meta.env.BASE_URL}collars/${view}/${FILE[type]}.svg`;

/**
 * Loader drawings: 56 × 112 units, sleeve 24 units thick on y = 56, the plate
 * face on the right edge (x = 56), collar extending left.
 */
export const LOADER_W = 56;
export const LOADER_H = 112;
export const LOADER_SLEEVE = 24;
