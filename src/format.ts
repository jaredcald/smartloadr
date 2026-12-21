import type { Plate } from './engine/plates';

/**
 * Every plate on one side, inside to outside: "45 · 45 · 2.5".
 * Units are only shown when kg and lb plates are mixed: "20 kg · 45 lb".
 */
export function perSideText(plates: Plate[]): string {
  if (plates.length === 0) return 'Empty Bar';
  const mixed = new Set(plates.map((p) => p.unit)).size > 1;
  return plates.map((p) => (mixed ? `${p.weight} ${p.unit}` : `${p.weight}`)).join(' · ');
}
