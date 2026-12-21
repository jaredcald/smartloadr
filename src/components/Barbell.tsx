import { type CSSProperties, useMemo } from 'react';
import { type Collar as ArtCollar, type Plate as ArtPlate, loader } from '../art/art.mjs';
import type { CollarType } from '../engine/collars';
import type { Sport } from '../engine/ladder';
import { plateLook } from '../engine/plateLook';
import type { Plate } from '../engine/plates';

interface Props {
  plates: Plate[];
  sport: Sport;
  collar: CollarType;
  size?: 'mini' | 'full';
}

/** Maps each app plate colour to its palette in the artwork. */
const PALETTE: Record<string, ArtPlate['color']> = {
  '#D7192D': 'red',
  '#1F57B8': 'blue',
  '#F2C230': 'yellow',
  '#2E9E4F': 'green',
  '#F4F4F4': 'white',
  '#B8BCC2': 'steel',
  '#7E858D': 'steel',
  '#3A3A3A': 'black',
};

const ART_COLLAR: Record<CollarType, ArtCollar> = {
  none: 'none',
  spring: 'spring',
  clamp: 'clamp',
  lever: 'lever',
  comp: 'competition',
  custom: 'lever',
};

/** Room the artwork has for plates, in its own units, with and without a collar. */
const ROOM_WITH_COLLAR = 353;
const ROOM_NO_COLLAR = 470;
const MIN_WIDTH = 10;
/** Artwork canvas and the shoulder the plates stack out from, in its units. */
const ART_W = 800;
const SHOULDER_X = 470;
/** Plates whose number is printed dark, as in the artwork. */
const DARK_INK = new Set<ArtPlate['color']>(['white', 'steel', 'yellow']);

interface Label {
  text: string;
  /** Plate centre, % of the picture width. */
  left: number;
  /** Plate width in artwork units. It sets how small the label must get. */
  w: number;
  dark: boolean;
}

/**
 * Thin change plates get extra width in the labelled view so their number is
 * legible. Thicker plates still draw thicker. Plates 35 mm and up are unchanged.
 */
const legible = (mm: number) => Math.max(mm, 14 + mm * 0.6);

/**
 * One sleeve of the bar, side view, sleeve end toward the screen edge. Drawn by
 * the SmartLoadr artwork (src/art) as an image, so its gradient ids stay isolated.
 * Plates keep their relative thickness. A stack too wide for the picture is
 * narrowed evenly. The per-side plates are always given in text next to it.
 */
export function Barbell({ plates, sport, collar, size = 'full' }: Props) {
  const { src, labels } = useMemo(() => {
    const looks = plates.map((p) => plateLook(p, sport));
    // Collars only go on once there are plates to hold.
    const art = plates.length > 0 ? ART_COLLAR[collar] : 'none';
    const room = art === 'none' ? ROOM_NO_COLLAR : ROOM_WITH_COLLAR;
    const widths = looks.map((l) => (size === 'full' ? legible(l.thicknessMm) : l.thicknessMm));
    const total = widths.reduce((s, w) => s + w, 0);
    const shrink = total > room ? room / total : 1;
    const drawn: ArtPlate[] = plates.map((_, i) => ({
      color: PALETTE[looks[i].color] ?? 'steel',
      width: Math.max(MIN_WIDTH, widths[i] * shrink),
      height: Math.min(450, Math.max(50, looks[i].diameterMm)),
    }));
    // Labels are drawn as text over the picture, not inside it, so they keep
    // their own size instead of scaling with the artwork.
    let x = SHOULDER_X;
    const labels: Label[] = drawn.map((d, i) => {
      x -= d.width;
      return { text: String(plates[i].weight), left: ((x + d.width / 2) / ART_W) * 100, w: d.width, dark: DARK_INK.has(d.color) };
    });
    let svg = loader(drawn, art);
    // Thumbnail: crop to the loaded end of the sleeve, square.
    if (size === 'mini') {
      svg = svg.replace('width="800" height="500" viewBox="0 0 800 500"', 'width="500" height="500" viewBox="20 0 500 500"');
    }
    return { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), labels };
  }, [plates, sport, collar, size]);

  if (size === 'mini') return <img className="barbell barbell--mini" src={src} alt="" draggable={false} />;
  return (
    <div className="barbell barbell--full">
      <img src={src} alt="" draggable={false} />
      {labels.map((l, i) => (
        <span
          key={i}
          className={`plate-label${l.dark ? ' dark' : ''}`}
          style={{ left: `${l.left}%`, '--w': l.w } as CSSProperties}
          aria-hidden="true"
        >
          {l.text}
        </span>
      ))}
    </div>
  );
}
