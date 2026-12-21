import { useId } from 'react';
import { plateMarkInner } from './plateMark';

/**
 * SmartLoadr logo: the plate mark, then "Smart" light and "Loadr" bold.
 * Drawn in SVG and live text so it stays sharp at any size.
 */
export function Logo() {
  const id = `pm${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <span className="logo" role="img" aria-label="SmartLoadr">
      <svg
        className="logo-mark"
        viewBox="0 0 36 30"
        aria-hidden="true"
        // Built from fixed shapes in plateMark.ts, never from user input.
        dangerouslySetInnerHTML={{ __html: plateMarkInner(id) }}
      />
      <span className="logo-text" aria-hidden="true">
        <span className="logo-smart">Smart</span>
        <span className="logo-loadr">Loadr</span>
      </span>
    </span>
  );
}
