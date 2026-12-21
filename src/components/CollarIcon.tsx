import type { CollarType } from '../engine/collars';
import { collarArt } from './collarArt';

/** The collar as you'd recognise it in a gym; the tile's label names it. */
export function CollarIcon({ type }: { type: CollarType }) {
  return <img className="collar-icon" src={collarArt('selection', type)} alt="" draggable={false} />;
}
