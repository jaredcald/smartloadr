import { addLifter, migrateSingleUser } from '../lifters';
import { saveProfile, saveSettings, setActiveLifter } from '../storage';
import { TEST_LIFTERS } from './lifters';

/**
 * Development only: open the app with ?lifter=powerlifter or ?lifter=olympic
 * to add that test lifter to "Who's lifting?" (replacing their setup and
 * profile if they're already there). The query is then removed so a reload
 * doesn't load them again.
 */
export function loadLifterFromUrl(): void {
  const url = new URL(window.location.href);
  const id = url.searchParams.get('lifter');
  if (!id) return;
  const lifter = TEST_LIFTERS.find((l) => l.id === id);
  if (lifter) {
    // Keep anything saved before lifters existed as its own lifter first.
    migrateSingleUser(Date.now());
    const lifterId = `test-${lifter.id}`;
    setActiveLifter(lifterId);
    saveSettings(lifter.settings);
    saveProfile(lifter.profile);
    setActiveLifter(null);
    addLifter({ id: lifterId, name: lifter.profile.about?.name ?? lifter.label, createdAt: Date.now() });
  }
  url.searchParams.delete('lifter');
  window.history.replaceState(null, '', url);
}
