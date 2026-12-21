import { useState } from 'react';
import { CollarIcon } from '../components/CollarIcon';
import { COLLAR_TYPES, defaultCollars } from '../engine/collars';
import { PRESETS } from '../engine/defaults';
import type { Sport } from '../engine/ladder';
import { plateLook } from '../engine/plateLook';
import { type Equipment, type PlateSpec, collarsKg, plateId } from '../engine/plates';
import type { RestTimes } from '../engine/run';
import { type Unit, formatWeight, toKg } from '../engine/units';
import { type Settings, restTimes } from '../storage';

const BARS: { weight: number; unit: Unit }[] = [
  { weight: 20, unit: 'kg' },
  { weight: 15, unit: 'kg' },
  { weight: 45, unit: 'lb' },
  { weight: 35, unit: 'lb' },
];

/** The unit of the plates turned on, or the bar's unit if they're mixed. */
export function plateUnitOf(eq: Equipment): Unit {
  const units = new Set(eq.plates.filter((p) => p.available).map((p) => p.unit));
  return units.size === 1 ? [...units][0] : eq.barUnit;
}

/** The standard equipment for kg or lb plates, keeping the chosen collars. */
export function presetFor(unit: Unit, collars?: Equipment['collars']): Equipment {
  const eq = structuredClone(PRESETS.find((p) => p.id === unit)!.equipment);
  return collars ? { ...eq, collars } : eq;
}

const REST_ROWS: [keyof RestTimes, string][] = [
  ['light', 'Light warm-ups'],
  ['heavy', 'Heavy warm-ups'],
  ['work', 'Working sets'],
  ['heavyWork', 'Heavy sets (1–3 reps)'],
  ['attempt', 'Max attempts'],
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

interface EqProps {
  eq: Equipment;
  onChange: (eq: Equipment) => void;
}

/* ---------- Pieces shared by first-time setup and Gym Equipment ---------- */

/** Pounds or kilos: switching loads that unit's standard plates and bar. */
export function MeasurementPicker({ unit, eq, onChange }: EqProps & { unit: Unit | null }) {
  return (
    <div className="segmented">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          className={unit === p.id ? 'on' : ''}
          aria-pressed={unit === p.id}
          onClick={() => unit !== p.id && onChange(presetFor(p.id as Unit, eq.collars))}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export function PlatesPicker({ unit, sport, eq, onChange }: EqProps & { unit: Unit; sport: Sport }) {
  const toggle = (spec: PlateSpec) =>
    onChange({ ...eq, plates: eq.plates.map((p) => (plateId(p) === plateId(spec) ? { ...p, available: !p.available } : p)) });
  return (
    <div className="tiles two">
      {eq.plates
        .filter((p) => p.unit === unit)
        .map((p) => {
          const look = plateLook({ id: plateId(p), weight: p.weight, unit: p.unit, kg: toKg(p.weight, p.unit) }, sport);
          return (
            <button
              key={plateId(p)}
              className={`tile row-tile ${p.available ? 'on' : ''}`}
              aria-pressed={p.available}
              onClick={() => toggle(p)}
            >
              <span className="swatch-box">
                <span
                  className="swatch"
                  style={{
                    background: look.color,
                    borderColor: look.edge,
                    height: `${Math.round(10 + (look.diameterMm / 450) * 30)}px`,
                    width: `${Math.round(6 + (look.thicknessMm / 66) * 10)}px`,
                  }}
                />
              </span>
              <span className="tile-name">
                {p.weight} {p.unit}
              </span>
              <span className="check" aria-hidden>
                {p.available ? '✓' : ''}
              </span>
            </button>
          );
        })}
    </div>
  );
}

export function BarPicker({ eq, onChange }: EqProps) {
  const isStdBar = BARS.some((b) => b.weight === eq.barWeight && b.unit === eq.barUnit);
  const [customBar, setCustomBar] = useState(!isStdBar);
  return (
    <>
      <div className="tiles four">
        {BARS.map((b) => {
          const on = !customBar && eq.barWeight === b.weight && eq.barUnit === b.unit;
          return (
            <button
              key={`${b.weight}${b.unit}`}
              className={`tile stack-tile ${on ? 'on' : ''}`}
              aria-pressed={on}
              onClick={() => {
                setCustomBar(false);
                onChange({ ...eq, barWeight: b.weight, barUnit: b.unit });
              }}
            >
              <span className="tile-name">
                {b.weight} {b.unit}
              </span>
            </button>
          );
        })}
      </div>
      {customBar ? (
        <div className="row gap">
          <span className="hint">Bar Weight</span>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            value={eq.barWeight}
            onChange={(e) => onChange({ ...eq, barWeight: Number(e.target.value) || 0 })}
            autoFocus
          />
          <UnitToggle unit={eq.barUnit} onChange={(barUnit) => onChange({ ...eq, barUnit })} />
        </div>
      ) : (
        <button className="link" onClick={() => setCustomBar(true)}>
          Different Bar Weight
        </button>
      )}
    </>
  );
}

export function CollarPicker({ eq, onChange }: EqProps) {
  return (
    <>
      <div className="tiles three">
        {COLLAR_TYPES.filter((c) => c.type !== 'custom').map((c) => {
          const on = eq.collars.type === c.type;
          const shown = on ? eq.collars : c;
          return (
            <button
              key={c.type}
              className={`tile stack-tile ${on ? 'on' : ''}`}
              aria-pressed={on}
              aria-label={c.name}
              onClick={() => !on && onChange({ ...eq, collars: defaultCollars(c.type) })}
            >
              <CollarIcon type={c.type} />
              <span className="tile-name">{c.short}</span>
              <small>{c.type === 'none' ? '—' : formatWeight(toKg(shown.weight, shown.unit), shown.unit)}</small>
            </button>
          );
        })}
      </div>
      {eq.collars.type !== 'none' && (
        <p className="hint">The pair adds {formatWeight(collarsKg(eq.collars), eq.collars.unit)} to every total.</p>
      )}
    </>
  );
}

export function RestPicker({ rest, onChange }: { rest: RestTimes; onChange: (r: RestTimes) => void }) {
  return (
    <ul className="rest-list">
      {REST_ROWS.map(([key, name]) => (
        <li key={key} className="rest-row">
          <span>{name}</span>
          <span className="stepper">
            <button
              aria-label={`Shorter rest, ${name}`}
              onClick={() => onChange({ ...rest, [key]: Math.max(15, rest[key] - 15) })}
            >
              −
            </button>
            <output>{clock(rest[key])}</output>
            <button
              aria-label={`Longer rest, ${name}`}
              onClick={() => onChange({ ...rest, [key]: Math.min(900, rest[key] + 15) })}
            >
              +
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Gym Equipment screen (opened from Profile) ---------- */

interface Props {
  initial: Settings;
  onSave: (settings: Settings) => void;
}

/** Plates, bar, collars and rest times: for when the gym changes. */
export function Setup({ initial, onSave }: Props) {
  // The lifter picks the discipline in the Lifter Profile. This screen leaves it alone.
  const sport = initial.sport;
  const [eq, setEq] = useState<Equipment>(initial.equipment);
  const [rest, setRest] = useState<RestTimes>(restTimes(initial));
  const [unit, setUnit] = useState<Unit>(plateUnitOf(initial.equipment));
  const owned = eq.plates.some((p) => p.available);
  const changeUnit = (next: Equipment) => {
    setUnit(next.barUnit);
    setEq(next);
  };

  return (
    <div className="screen">
      <h1 className="title">Gym Equipment</h1>

      <section className="card">
        <h2 className="label">Measurement Type</h2>
        <MeasurementPicker unit={unit} eq={eq} onChange={changeUnit} />
      </section>

      <section className="card" key={unit}>
        <h2 className="label">Plates Available</h2>
        <PlatesPicker unit={unit} sport={sport} eq={eq} onChange={setEq} />
      </section>

      <section className="card">
        <h2 className="label">Bar</h2>
        <BarPicker eq={eq} onChange={setEq} />
      </section>

      <section className="card">
        <h2 className="label">Collars</h2>
        <CollarPicker eq={eq} onChange={setEq} />
      </section>

      <section className="card">
        <h2 className="label">Rest Times</h2>
        <p className="hint">The timer suggests these after each set. You can always change it on the day.</p>
        <RestPicker rest={rest} onChange={setRest} />
      </section>

      <div className="footer">
        <button className="primary" disabled={!owned} onClick={() => onSave({ ...initial, sport, equipment: eq, rest })}>
          {owned ? 'Save' : 'Turn On at Least One Plate'}
        </button>
      </div>
    </div>
  );
}

export function UnitToggle({ unit, onChange }: { unit: Unit; onChange: (u: Unit) => void }) {
  return (
    <div className="segmented small">
      {(['kg', 'lb'] as Unit[]).map((u) => (
        <button key={u} className={unit === u ? 'on' : ''} onClick={() => onChange(u)}>
          {u}
        </button>
      ))}
    </div>
  );
}
