import { saveProfile, saveSettings } from '../storage';
import { TEST_LIFTERS } from './lifters';

/**
 * Development only: open the app with ?lifter=powerlifter or ?lifter=olympic
 * to replace the saved Setup and Lifter Profile with that test lifter's.
 * This overwrites what's saved in this browser. The query is then removed so
 * a reload doesn't load the lifter again.
 */
export function loadLifterFromUrl(): void {
  const url = new URL(window.location.href);
  const id = url.searchParams.get('lifter');
  if (!id) return;
  const lifter = TEST_LIFTERS.find((l) => l.id === id);
  if (lifter) {
    saveSettings(lifter.settings);
    saveProfile(lifter.profile);
  }
  url.searchParams.delete('lifter');
  window.history.replaceState(null, '', url);
}
