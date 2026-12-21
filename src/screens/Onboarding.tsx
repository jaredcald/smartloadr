import { useEffect, useState } from 'react';
import { DEFAULT_PRESET, LIFTS, SPORT_NAMES } from '../engine/defaults';
import type { Sport } from '../engine/ladder';
import type { MaxEntry } from '../engine/maxes';
import type { Equipment } from '../engine/plates';
import { DEFAULT_REST } from '../engine/run';
import type { Unit } from '../engine/units';
import { type Lifter, addLifter, hashPin, newLifterId } from '../lifters';
import { saveProfile, saveSettings, setActiveLifter } from '../storage';
import { PinPad } from './Lifters';
import { BarPicker, CollarPicker, MeasurementPicker, PlatesPicker, presetFor } from './Setup';

interface Props {
  onDone: (lifter: Lifter) => void;
  /** Back to the lifter list. Missing for the first lifter on the phone. */
  onCancel?: () => void;
}

const STEPS = ['name', 'discipline', 'units', 'plates', 'collars', 'maxes', 'pin'] as const;
type StepName = (typeof STEPS)[number];

const QUESTION: Record<StepName, string> = {
  name: 'What’s your name?',
  discipline: 'How do you train?',
  units: 'Pounds or kilos?',
  plates: 'Which plates does your gym have?',
  collars: 'Which collars do you use?',
  maxes: 'Your best lifts',
  pin: 'Lock your profile?',
};

const SPORT_BLURB: Record<Sport, string> = {
  pl: 'Squat, bench press and deadlift.',
  oly: 'Snatch, clean & jerk, and their squats and pulls.',
};

/**
 * First-time setup for a new lifter, one question per screen. Everything it
 * asks is saved to their profile and can be changed there later.
 */
export function Onboarding({ onDone, onCancel }: Props) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [bodyweight, setBodyweight] = useState('');
  const [sport, setSport] = useState<Sport>('pl');
  const [unitPicked, setUnitPicked] = useState(false);
  const [eq, setEq] = useState<Equipment>(() => presetFor(DEFAULT_PRESET.pl as Unit));
  const [maxes, setMaxes] = useState<Record<string, string>>({});
  const [pin, setPin] = useState<string | null>(null);
  const [choosingPin, setChoosingPin] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const unit: Unit = eq.barUnit;
  const current = STEPS[step];
  const ready: Record<StepName, boolean> = {
    name: name.trim() !== '',
    discipline: true,
    units: eq.barWeight > 0,
    plates: eq.plates.some((p) => p.available && p.unit === unit),
    collars: true,
    maxes: true,
    pin: true,
  };

  const chooseSport = (s: Sport) => {
    setSport(s);
    // Until pounds or kilos is picked, follow the discipline's usual unit.
    if (!unitPicked) setEq(presetFor(DEFAULT_PRESET[s] as Unit, eq.collars));
  };

  const finish = async () => {
    setSaving(true);
    const id = newLifterId(Date.now());
    const lifter: Lifter = {
      id,
      name: name.trim(),
      createdAt: Date.now(),
      ...(pin ? { pinHash: await hashPin(id, pin) } : {}),
    };
    const saved: Record<string, MaxEntry> = {};
    for (const [lift, w] of Object.entries(maxes)) if (Number(w) > 0) saved[lift] = { weight: Number(w), unit };
    setActiveLifter(id);
    saveSettings({ sport, equipment: eq, rest: DEFAULT_REST });
    saveProfile({
      about: {
        name: lifter.name,
        age: Number(age) > 0 ? Math.round(Number(age)) : 0,
        bodyweight: Number(bodyweight) > 0 ? Number(bodyweight) : 0,
        unit,
      },
      maxes: saved,
    });
    addLifter(lifter);
    onDone(lifter);
  };

  const next = () => (step === STEPS.length - 1 ? void finish() : setStep(step + 1));
  const back = () => (step === 0 ? onCancel?.() : setStep(step - 1));

  if (choosingPin) {
    return (
      <PinPad
        title="Choose a PIN"
        onSet={(p) => {
          setPin(p);
          setChoosingPin(false);
        }}
        onCancel={() => setChoosingPin(false)}
      />
    );
  }

  return (
    <div className="screen onboarding">
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1}>
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <p className="hint">
        Step {step + 1} of {STEPS.length}
      </p>
      <h1 className="title">{QUESTION[current]}</h1>

      {current === 'name' && (
        <section className="card">
          <label className="field">
            <span className="label">Name</span>
            <input
              className="input wide"
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ready.name && next()}
              autoFocus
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
                placeholder="Optional"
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
                placeholder="Optional"
                value={bodyweight}
                onChange={(e) => setBodyweight(e.target.value)}
              />
            </label>
            <span className="work-unit">{unit}</span>
          </div>
        </section>
      )}

      {current === 'discipline' && (
        <div className="choice-list">
          {(['pl', 'oly'] as Sport[]).map((s) => (
            <button
              key={s}
              className={`choice-card ${sport === s ? 'on' : ''}`}
              aria-pressed={sport === s}
              onClick={() => chooseSport(s)}
            >
              <span className="choice-name">{SPORT_NAMES[s]}</span>
              <span className="hint">{SPORT_BLURB[s]}</span>
            </button>
          ))}
        </div>
      )}

      {current === 'units' && (
        <>
          <section className="card">
            <h2 className="label">Measurement Type</h2>
            <MeasurementPicker
              unit={unit}
              eq={eq}
              onChange={(e) => {
                setUnitPicked(true);
                setEq(e);
              }}
            />
          </section>
          <section className="card">
            <h2 className="label">Bar</h2>
            <BarPicker key={unit} eq={eq} onChange={setEq} />
          </section>
        </>
      )}

      {current === 'plates' && (
        <section className="card">
          <p className="hint">Tap to turn plates on or off. You can change this any time from your profile.</p>
          <PlatesPicker unit={unit} sport={sport} eq={eq} onChange={setEq} />
        </section>
      )}

      {current === 'collars' && (
        <section className="card">
          <CollarPicker eq={eq} onChange={setEq} />
        </section>
      )}

      {current === 'maxes' && (
        <>
          <p className="sub">Your best single in the last 12 months. Optional: warm-ups and % of max use them.</p>
          <section className="card">
            <ul className="max-list">
              {LIFTS[sport].map((lift) => (
                <li key={lift} className="max-row">
                  <span className="max-lift">{lift}</span>
                  <div className="max-inputs">
                    <input
                      className="input"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      placeholder="Max"
                      aria-label={`${lift} max`}
                      value={maxes[lift] ?? ''}
                      onChange={(e) => setMaxes({ ...maxes, [lift]: e.target.value })}
                    />
                    <span className="work-unit">{unit}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {current === 'pin' && (
        <section className="card">
          <p className="hint">
            A 4-digit PIN keeps others on this phone out of your profile. It’s a simple lock, not a password.
          </p>
          {pin ? (
            <div className="row gap">
              <span className="grow">PIN set</span>
              <button className="link" onClick={() => setPin(null)}>
                Remove
              </button>
            </div>
          ) : (
            <button className="secondary" onClick={() => setChoosingPin(true)}>
              Add a PIN
            </button>
          )}
        </section>
      )}

      <div className="footer wizard-footer">
        {(step > 0 || onCancel) && (
          <button className="secondary" onClick={back}>
            {step === 0 ? 'Cancel' : 'Back'}
          </button>
        )}
        <button className="primary" disabled={!ready[current] || saving} onClick={next}>
          {step === STEPS.length - 1
            ? 'Start Lifting'
            : (current === 'maxes' && !Object.values(maxes).some((v) => Number(v) > 0)) || (current === 'pin' && !pin)
              ? 'Skip'
              : 'Next'}
        </button>
      </div>
    </div>
  );
}

