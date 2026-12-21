import type { CollarType } from '../engine/collars';
import { collarArt } from './collarArt';

/** The collar as it looks in a gym. The tile's label gives its name. */
export function CollarIcon({ type }: { type: CollarType }) {
  return <img className="collar-icon" src={collarArt('selection', type)} alt="" draggable={false} />;
}
