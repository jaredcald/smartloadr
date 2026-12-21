import { useEffect } from 'react';
import { Logo } from '../components/Logo';

/** The logo on its own for a moment when the app opens, then on to the lifters. */
export function Splash({ onDone, ms = 1100 }: { onDone: () => void; ms?: number }) {
  useEffect(() => {
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [onDone, ms]);
  return (
    <div className="splash" onClick={onDone}>
      <div className="splash-logo">
        <Logo />
      </div>
      <p className="splash-tag">Load smarter. Lift heavier.</p>
    </div>
  );
}
