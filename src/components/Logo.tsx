/**
 * SmartLoadr logo: a stack of bumper plates (green, yellow, blue, red) seen at
 * an angle, then "Smart" light and "Loadr" bold. Drawn in SVG and live text so it
 * stays sharp at any size. The original artwork is in public/brand/.
 */
const PLATES: ReadonlyArray<readonly [number, string, string]> = [
  // [x offset, face colour, edge colour], back to front
  [0, '#2DB34A', '#1E8434'],
  [5, '#F5C518', '#C79C0C'],
  [10, '#1F6FE0', '#1552AC'],
  [15, '#E8202A', '#B3141C'],
];

export function Logo() {
  return (
    <span className="logo" role="img" aria-label="SmartLoadr">
      <svg className="logo-mark" viewBox="0 0 36 30" aria-hidden="true">
        {PLATES.map(([dx, face, edge], i) => (
          <g key={i}>
            <ellipse cx={11 + dx} cy={15} rx={9} ry={13.5} fill={edge} />
            <ellipse cx={12.5 + dx} cy={15} rx={8.5} ry={13} fill={face} />
          </g>
        ))}
        <ellipse cx={27.5} cy={15} rx={6.2} ry={9.8} fill="none" stroke="#B3141C" strokeWidth={0.8} opacity={0.6} />
        <ellipse cx={27.5} cy={15} rx={1.9} ry={2.6} fill="#090B10" />
      </svg>
      <span className="logo-text" aria-hidden="true">
        <span className="logo-smart">Smart</span>
        <span className="logo-loadr">Loadr</span>
      </span>
    </span>
  );
}
