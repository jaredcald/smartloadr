/*
 * The SmartLoadr plate mark: four bumper plates (green, yellow, blue, red)
 * stacked like a short cylinder and seen from the front-right, so each back
 * plate shows its rounded side and only the red front face is in full view.
 * One SVG string feeds the logo, the favicon and the app icons.
 */
const CY = 15;
const RX = 8.2;
const RY = 13.2;
/** Plate thickness, in viewBox units. */
const T = 4.2;
/** Centre of the back face of the back plate. */
const X0 = 9.6;
const FRONT = X0 + 4 * T;

const PLATES: ReadonlyArray<readonly [string, string]> = [
  // [side colour, seam colour], back to front
  ['#2DB34A', '#17722D'],
  ['#F5C518', '#B08A06'],
  ['#1F6FE0', '#134A9E'],
  ['#E8202A', '#A3111A'],
];

/** Plate side from the back face at x=a to the front face at x=a+T. */
const side = (a: number) => {
  const b = a + T;
  return `M${a} ${CY - RY}H${b}A${RX} ${RY} 0 0 1 ${b} ${CY + RY}H${a}A${RX} ${RY} 0 0 1 ${a} ${CY - RY}Z`;
};
/** Left half of an ellipse at x: the seam where one plate meets the next. */
const seam = (x: number) => `M${x} ${CY + RY}A${RX} ${RY} 0 0 1 ${x} ${CY - RY}`;

const fmt = (n: number) => String(Math.round(n * 100) / 100);
const ell = (cx: number, rx: number, ry: number, attrs: string) =>
  `<ellipse cx="${fmt(cx)}" cy="${CY}" rx="${fmt(rx)}" ry="${fmt(ry)}" ${attrs}/>`;

/**
 * The mark's inner SVG (viewBox 0 0 36 30). `id` keeps gradient ids unique
 * when the mark appears more than once on a page.
 */
export function plateMarkInner(id = 'pm'): string {
  const sideShade = `${id}-side`;
  const faceShade = `${id}-face`;
  const defs =
    `<defs>` +
    `<linearGradient id="${sideShade}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#fff" stop-opacity=".34"/>` +
    `<stop offset=".28" stop-color="#fff" stop-opacity=".06"/>` +
    `<stop offset=".6" stop-color="#000" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#000" stop-opacity=".42"/>` +
    `</linearGradient>` +
    `<linearGradient id="${faceShade}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#fff" stop-opacity=".2"/>` +
    `<stop offset=".55" stop-color="#fff" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="#000" stop-opacity=".22"/>` +
    `</linearGradient>` +
    `</defs>`;

  let body = '';
  PLATES.forEach(([colour, seamColour], i) => {
    const a = X0 + i * T;
    body += `<path d="${side(a)}" fill="${colour}"/>`;
    body += `<path d="${side(a)}" fill="url(#${sideShade})"/>`;
    // Groove between this plate and the one behind it.
    if (i > 0) body += `<path d="${seam(a)}" fill="none" stroke="${seamColour}" stroke-width=".7"/>`;
  });

  // Front face of the red plate: rounded lip, flat face, raised ring, hub and hole.
  body += ell(FRONT, RX, RY, 'fill="#C2141E"');
  body += ell(FRONT + 0.45, RX - 0.75, RY - 0.95, 'fill="#E8202A"');
  body += ell(FRONT + 0.45, RX - 0.75, RY - 0.95, `fill="url(#${faceShade})"`);
  body += ell(FRONT + 0.6, 5.9, 9.4, 'fill="none" stroke="#B3121B" stroke-width=".9"');
  body += ell(FRONT + 0.75, 5.9, 9.4, 'fill="none" stroke="#FF6B70" stroke-opacity=".45" stroke-width=".4"');
  body += ell(FRONT + 0.6, 2.5, 3.7, 'fill="#D41A24"');
  body += ell(FRONT + 0.75, 1.45, 2.15, 'fill="#090B10"');
  return defs + body;
}

/** A standalone SVG of the mark, for the favicon and icon rendering. */
export function plateMarkSvg(viewBox = '0 0 36 30', background?: string): string {
  const [x, y, w, h] = viewBox.split(' ');
  const bg = background ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${bg}${plateMarkInner()}</svg>`;
}
