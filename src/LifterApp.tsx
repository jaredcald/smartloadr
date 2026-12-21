import { useEffect, useState } from 'react';
import { DEFAULT_PRESET, PRESETS } from './engine/defaults';
import type { SessionInput } from './engine/ladder';
import { Logo } from './components/Logo';
import { type Lifter, removeLifter, updateLifter } from './lifters';
import { type Run, finish, isComplete, startRun } from './engine/run';
import { fromKg, roundTo } from './engine/units';
import { Gym } from './screens/Gym';
import { History } from './screens/History';
import { Summary } from './screens/Summary';
import { NewSession } from './screens/NewSession';
import { Overview } from './screens/Overview';
import { Profile, type ProfileForm } from './screens/Profile';
import { Setup } from './screens/Setup';
import {
  type Settings,
  addToHistory,
  hasSavedProfile,
  loadHistory,
  loadProfile,
  loadRun,
  loadSettings,
  restoreBackup,
  saveProfile,
  saveRun,
  saveSettings,
} from './storage';

type Screen = 'setup' | 'new' | 'overview' | 'profile' | 'gym' | 'summary' | 'history';

const FIRST_RUN: Settings = {
  sport: 'pl',
  equipment: PRESETS.find((p) => p.id === DEFAULT_PRESET.pl)!.equipment,
};

interface Props {
  /** The lifter whose data this is. Storage already reads and writes their keys. */
  lifter: Lifter;
  /** Back to the sign-in screen. */
  onSwitch: () => void;
  /** The lifter list changed (renamed, PIN, removed). */
  onLiftersChanged: (lifters: Lifter[]) => void;
}

/** The app for one lifter: New Session, workouts, history and their profile. */
export function LifterApp({ lifter, onSwitch, onLiftersChanged }: Props) {
  const [stored] = useState(loadSettings);
  const [settings, setSettings] = useState<Settings>(stored ?? FIRST_RUN);
  /** The workout in progress, if any: reopening the app goes straight back to it. */
  const [run, setRun] = useState<Run | null>(() => {
    const r = loadRun();
    return r && !r.finishedAt ? r : null;
  });
  const [screen, setScreen] = useState<Screen>(stored ? (run ? 'gym' : 'new') : 'setup');
  const [finished, setFinished] = useState<Run | null>(null);
  const [workouts, setWorkouts] = useState(loadHistory);
  const [session, setSession] = useState<SessionInput[] | null>(null);
  const [hasSaved, setHasSaved] = useState(stored !== null);
  const [profile, setProfile] = useState(loadProfile);
  const [profileSaved, setProfileSaved] = useState(hasSavedProfile);
  /** Screens visited before this one, for the Back button. */
  const [history, setHistory] = useState<Screen[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  /** Profile edits not yet saved, kept while Gym Equipment is open. */
  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null);
  useEffect(() => {
    if (screen !== 'profile' && screen !== 'setup') setProfileForm(null);
  }, [screen]);
  // Each screen opens at its top, not where the last one was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const go = (next: Screen) => {
    setMenuOpen(false);
    if (next === screen) return;
    setHistory((h) => [...h, screen]);
    setScreen(next);
  };
  /** After saving, land on `next` with a fresh history. */
  const land = (next: Screen) => {
    setHistory([]);
    setScreen(next);
  };
  const back = () => {
    const prev = history.at(-1) ?? 'new';
    setHistory((h) => h.slice(0, -1));
    setScreen(prev === 'overview' && !session ? 'new' : prev);
  };
  const canGoBack = hasSaved && screen !== 'new' && screen !== 'summary';

  const endRun = (r: Run) => {
    saveRun(null);
    setRun(null);
    // A workout with nothing marked isn't worth keeping.
    if (!r.sets.some((s) => s.status === 'done' || s.status === 'missed')) {
      land(session ? 'overview' : 'new');
      return;
    }
    const done = finish(r, Date.now());
    setWorkouts(addToHistory(done));
    setFinished(done);
    land('summary');
  };
  /** Saves every tap at once. The workout ends when the last set is marked. */
  const updateRun = (r: Run) => {
    if (isComplete(r) && r.pendingMiss === null) return endRun(r);
    saveRun(r);
    setRun(r);
  };
  const start = () => {
    if (!session) return;
    if (run && !window.confirm('Start over? The workout in progress will be lost.')) return;
    const r = startRun(session, settings.equipment, Date.now());
    saveRun(r);
    setRun(r);
    go('gym');
  };

  return (
    <div className="app">
      <nav className="topbar">
        {canGoBack ? (
          <button className="ghost" onClick={back}>
            ‹ Back
          </button>
        ) : (
          <span />
        )}
        <Logo />
        {hasSaved ? (
          <div className="menu">
            <button
              className="ghost menu-button"
              aria-label="Menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className="burger" aria-hidden="true" />
            </button>
            {menuOpen && (
              <>
                <div className="menu-scrim" onClick={() => setMenuOpen(false)} />
                <ul className="menu-list" role="menu">
                  <li role="none" className="menu-who">
                    {lifter.name}
                  </li>
                  {(
                    [
                      ['new', 'New Session'],
                      ...(run ? ([['gym', 'Workout']] as const) : []),
                      ['history', 'History'],
                      ['profile', 'Profile'],
                    ] as const
                  ).map(([target, name]) => (
                    <li key={target} role="none">
                      <button
                        role="menuitem"
                        className={screen === target ? 'on' : ''}
                        onClick={() => go(target)}
                      >
                        {name}
                      </button>
                    </li>
                  ))}
                  <li role="none">
                    <button role="menuitem" onClick={onSwitch}>
                      Sign Out
                    </button>
                  </li>
                </ul>
              </>
            )}
          </div>
        ) : (
          <span />
        )}
      </nav>

      <main>
        {screen === 'setup' && (
          <Setup
            initial={settings}
            onSave={(s) => {
              saveSettings(s);
              setSettings(s);
              setHasSaved(true);
              back();
            }}
          />
        )}
        {screen === 'new' && (
          <NewSession
            key={`${settings.sport}-${profileSaved}`}
            settings={settings}
            profileSaved={profileSaved}
            profile={profile}
            onOpenProfile={() => go('profile')}
            initial={session}
            onBuild={(exercises) => {
              setSession(exercises);
              go('overview');
            }}
          />
        )}
        {screen === 'overview' && session && (
          <Overview settings={settings} inputs={session} onEdit={back} onStart={start} />
        )}
        {screen === 'gym' && run && (
          <Gym
            run={run}
            settings={settings}
            onChange={updateRun}
            onEnd={() => {
              if (window.confirm('End the workout? Sets not done are marked skipped.')) endRun(run);
            }}
          />
        )}
        {screen === 'summary' && finished && (
          <Summary
            run={finished}
            profile={profile}
            onSaveMax={(lift, kg, unit) => {
              const p = { ...profile, maxes: { ...profile.maxes, [lift]: { weight: roundTo(fromKg(kg, unit), 2), unit } } };
              saveProfile(p);
              setProfile(p);
              setProfileSaved(true);
            }}
            onDone={() => land('new')}
          />
        )}
        {screen === 'history' && (
          <History
            history={workouts}
            onRestore={(b) => {
              restoreBackup(b);
              const s = loadSettings();
              if (s) {
                setSettings(s);
                setHasSaved(true);
              }
              setProfile(loadProfile());
              setProfileSaved(hasSavedProfile());
              setWorkouts(loadHistory());
            }}
          />
        )}
        {screen === 'profile' && (
          <Profile
            lifter={lifter}
            profile={profile}
            settings={settings}
            restore={profileForm}
            onEditEquipment={(unsaved) => {
              setProfileForm(unsaved);
              go('setup');
            }}
            onPinChange={(pinHash) => onLiftersChanged(updateLifter(lifter.id, { pinHash }))}
            onRemove={() => {
              saveRun(null);
              onLiftersChanged(removeLifter(lifter.id));
              onSwitch();
            }}
            onSave={(p, sport) => {
              saveProfile(p);
              setProfile(p);
              setProfileSaved(true);
              const name = p.about?.name.trim();
              if (name && name !== lifter.name) onLiftersChanged(updateLifter(lifter.id, { name }));
              if (sport !== settings.sport) {
                const s = { ...settings, sport };
                saveSettings(s);
                setSettings(s);
              }
              back();
            }}
          />
        )}
      </main>
    </div>
  );
}
