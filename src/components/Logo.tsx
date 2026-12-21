import plates from '../assets/plates.webp';

/**
 * SmartLoadr logo: the bumper-plate stack, then "Smart" light and "Loadr" bold.
 * The plate artwork's full-size original is public/brand/plates-source.webp.
 */
export function Logo() {
  return (
    <span className="logo" role="img" aria-label="SmartLoadr">
      <img className="logo-mark" src={plates} alt="" aria-hidden="true" draggable={false} />
      <span className="logo-text" aria-hidden="true">
        <span className="logo-smart">Smart</span>
        <span className="logo-loadr">Loadr</span>
      </span>
    </span>
  );
}
