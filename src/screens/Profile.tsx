import { useState } from 'react';
import { COLLAR_TYPES } from '../engine/collars';
import { LIFTS, SPORT_NAMES } from '../engine/defaults';
import type { Sport } from '../engine/ladder';
import type { About, MaxEntry, Profile as ProfileData } from '../engine/maxes';
import { type Unit, formatWeight, toKg } from '../engine/units';
import { type Lifter, hashPin } from '../lifters';
import type { Settings } from '../storage';
import { PinPad } from './Lifters';
import { UnitToggle } from './Setup';

interface Props {
  lifter: Lifter;
  profile: ProfileData;
  settings: Settings;
  /** Saves the profile and the chosen discipline, which sets the lifts on New Session. */
  onSave: (profile: ProfileData, sport: Sport) => void;
  /**
   * Opens Gym Equipment: plates, bar, collars, rest times. Gets the unsaved
   * form so it can be handed back as `restore` on return.
   */
  onEditEquipment: (unsaved: ProfileForm) => void;
  /** Unsaved changes from before Gym Equipment was opened. */
  restore?: ProfileForm | null;
  /** New PIN hash, or undefined to remove the PIN. */
  onPinChange: (pinHash: string | undefined) => void;
  onRemove: () => void;
}

/** "45 lb bar · Spring clips", then the plates on, heaviest first. */
function gymSummary(settings: Settings): { setup: string; plates: string } {
  const eq = settings.equipment;
  const collar = COLLAR_TYPES.find((c) => c.type === eq.collars.type);
  const plates = eq.plates
    .filter((p) => p.available)
    .sort((a, b) => toKg(b.weight, b.unit) - toKg(a.weight, a.unit));
  const mixed = new Set(plates.map((p) => p.unit)).size > 1;
  return {
    setup: `${formatWeight(toKg(eq.barWeight, eq.barUnit), eq.barUnit)} bar · ${collar?.name ?? 'No collars'}`,
    plates: mixed
      ? plates.map((p) => `${p.weight} ${p.unit}`).join(' · ')
      : `${plates.map((p) => p.weight).join(' · ')} ${plates[0]?.unit ?? ''}`,
  };
}

interface Draft {
  weight: string;
  unit: Unit;
  /** Kept from older entries that were saved with a date. */
  date?: string;
}

const STANDARD = new Set([...LIFTS.pl, ...LIFTS.oly]);

/** Everything typed on the Profile screen, before Save. */
export interface ProfileForm {
  name: string;
  age: string;
  bodyweight: string;
  bwUnit: Unit;
  tab: Sport;
  drafts: Record<string, Draft>;
  customLifts: string[];
}

export function Profile({ lifter, profile, settings, onSave, onEditEquipment, restore, onPinChange, onRemove }: Props) {
  const sport = settings.sport;
  const defaultUnit: Unit = settings.equipment.barUnit;
  const [choosingPin, setChoosingPin] = useState(false);
  const gym = gymSummary(settings);
  const [name, setName] = useState(restore?.name ?? profile.about?.name ?? '');
  const [age, setAge] = useState(restore?.age ?? (profile.about?.age ? String(profile.about.age) : ''));
  const [bodyweight, setBodyweight] = useState(
    restore?.bodyweight ?? (profile.about?.bodyweight ? String(profile.about.bodyweight) : ''),
  );
  const [bwUnit, setBwUnit] = useState<Unit>(restore?.bwUnit ?? profile.about?.unit ?? defaultUnit);

  const [tab, setTab] = useState<Sport>(restore?.tab ?? sport);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(
    () =>
      restore?.drafts ??
      Object.fromEntries(
        Object.entries(profile.maxes).map(([lift, m]) => [lift, { weight: String(m.weight), unit: m.unit, date: m.date }]),
      ),
  );
  const [customLifts, setCustomLifts] = useState<string[]>(
    () => restore?.customLifts ?? Object.keys(profile.maxes).filter((l) => !STANDARD.has(l)),
  );
  const [newLift, setNewLift] = useState('');

  const draftFor = (lift: string): Draft => drafts[lift] ?? { weight: '', unit: defaultUnit };
  const update = (lift: string, change: Partial<Draft>) => setDrafts({ ...drafts, [lift]: { ...draftFor(lift), ...change } });
  const clear = (lift: string) => {
    const next = { ...drafts };
    delete next[lift];
    setDrafts(next);
  };

  const addLift = () => {
    const lift = newLift.trim();
    if (!lift || STANDARD.has(lift) || customLifts.includes(lift)) return;
    setCustomLifts([...customLifts, lift]);
    setNewLift('');
  };

  const save = () => {
    const maxes: Record<string, MaxEntry> = {};
    for (const [lift, d] of Object.entries(drafts)) {
      const weight = Number(d.weight);
      if (weight > 0) maxes[lift] = d.date ? { weight, unit: d.unit, date: d.date } : { weight, unit: d.unit };
    }
    const about: About = {
      name: name.trim(),
      age: Number(age) > 0 ? Math.round(Number(age)) : 0,
      bodyweight: Number(bodyweight) > 0 ? Number(bodyweight) : 0,
      unit: bwUnit,
    };
    onSave({ about, maxes }, tab);
  };

  if (choosingPin) {
    return (
      <PinPad
        title={lifter.pinHash ? 'New PIN' : 'Choose a PIN'}
        onSet={async (pin) => {
          onPinChange(await hashPin(lifter.id, pin));
          setChoosingPin(false);
        }}
        onCancel={() => setChoosingPin(false)}
      />
    );
  }

  const row = (lift: string) => {
    const d = draftFor(lift);
    const filled = Number(d.weight) > 0;
    return (
      <li key={lift} className="max-row">
        <div className="max-head">
          <span className="max-lift">{lift}</span>
          {filled && (
            <button className="link" onClick={() => clear(lift)}>
              Clear
            </button>
          )}
        </div>
        <div className="max-inputs">
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="Max"
            aria-label={`${lift} max`}
            value={d.weight}
            onChange={(e) => update(lift, { weight: e.target.value })}
          />
          <UnitToggle unit={d.unit} onChange={(unit) => update(lift, { unit })} />
        </div>
      </li>
    );
  };

  return (
    <div className="screen">
      <h1 className="title">Lifter Profile</h1>

      <h2 className="section-title">About You</h2>
      <section className="card">
        <label className="field">
          <span className="label">Name</span>
          <input
            className="input wide"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="about-row">
          <label className="field">
            <span className="label">Age</span>
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="label">Bodyweight</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="Weight"
              value={bodyweight}
              onChange={(e) => setBodyweight(e.target.value)}
            />
          </label>
          <UnitToggle unit={bwUnit} onChange={setBwUnit} />
        </div>
      </section>

      <h2 className="section-title">Training Discipline</h2>
      <div className="segmented">
        {(['pl', 'oly'] as Sport[]).map((s) => (
          <button key={s} className={tab === s ? 'on' : ''} onClick={() => setTab(s)}>
            {SPORT_NAMES[s]}
          </button>
        ))}
      </div>

      <h2 className="section-title">Gym Equipment</h2>
      <section className="card">
        <p className="gym-setup">{gym.setup}</p>
        <p className="hint">Plates: {gym.plates}</p>
        <button
          className="secondary"
          onClick={() => onEditEquipment({ name, age, bodyweight, bwUnit, tab, drafts, customLifts })}
        >
          Edit Plates &amp; Equipment
        </button>
      </section>

      <h2 className="section-title">Max Lifts</h2>
      <p className="sub">Your best single for each lift in the last 12 months.</p>

      <section className="card">
        <ul className="max-list">{LIFTS[tab].map(row)}</ul>
      </section>

      <section className="card">
        <h2 className="label">Other Lifts</h2>
        {customLifts.length > 0 && <ul className="max-list">{customLifts.map(row)}</ul>}
        <div className="row gap">
          <input
            className="input wide"
            placeholder="e.g. Pause Squat"
            value={newLift}
            onChange={(e) => setNewLift(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addLift()}
          />
          <button className="chip" onClick={addLift} disabled={!newLift.trim()}>
            Add
          </button>
        </div>
      </section>

      <h2 className="section-title">Lifter</h2>
      <section className="card">
        <div className="row gap">
          <span className="grow">{lifter.pinHash ? 'PIN is on' : 'No PIN'}</span>
          <button className="link" onClick={() => setChoosingPin(true)}>
            {lifter.pinHash ? 'Change PIN' : 'Add a PIN'}
          </button>
          {lifter.pinHash && (
            <button className="link" onClick={() => onPinChange(undefined)}>
              Turn Off
            </button>
          )}
        </div>
      </section>

      <section className="card danger-card">
        <p className="hint">Deletes this lifter's profile, equipment and every saved workout from this phone.</p>
        <button
          className="danger-link"
          onClick={() => {
            const warning =
              `Remove ${lifter.name} from this phone? ` +
              `Their profile and every saved workout will be deleted. This can't be undone.`;
            if (window.confirm(warning)) onRemove();
          }}
        >
          Remove {lifter.name}
        </button>
      </section>

      <div className="footer">
        <button className="primary" onClick={save}>
          Save
        </button>
      </div>
    </div>
  );
}
