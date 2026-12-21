import { describe, expect, it } from 'vitest';
import { isoDay, oneYearBefore, withinLastYear } from './maxes';

describe('last-12-months rule', () => {
  it('goes back exactly one calendar year', () => {
    expect(oneYearBefore('2026-12-20')).toBe('2025-12-20');
    expect(oneYearBefore('2028-02-29')).toBe('2027-02-28');
  });

  it('accepts dates from a year ago up to today, and nothing else', () => {
    const today = '2026-12-20';
    expect(withinLastYear('2026-12-20', today)).toBe(true);
    expect(withinLastYear('2025-12-20', today)).toBe(true);
    expect(withinLastYear('2025-12-19', today)).toBe(false);
    expect(withinLastYear('2026-12-21', today)).toBe(false);
  });

  it('formats local dates as YYYY-MM-DD', () => {
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
