import { useState } from 'react';
import { CollarIcon } from '../components/CollarIcon';
import { COLLAR_TYPES, defaultCollars } from '../engine/collars';
import { PRESETS } from '../engine/defaults';
import { plateLook } from '../engine/plateLook';
import { type Equipment, type PlateSpec, collarsKg, plateId } from '../engine/plates';
import { type Unit, formatWeight, toKg } from '../engine/units';
import type { RestTimes } from '../engine/run';
import { type Settings, restTimes } from '../storage';

const BARS: { weight: number; unit: Unit }[] = [
  { weight: 20, unit: 'kg' },
  { weight: 15, unit: 'kg' },
  { weight: 45, unit: 'lb' },
  { weight: 35, unit: 'lb' },
];

interface Props {
  initial: Settings;
  /** No setup saved yet: nothing is picked under "Start from". */
  firstRun: boolean;
  onSave: (settings: Settings) => void;
}

/** Which plate list a saved setup was built from. */
/** The unit of the plates turned on in Setup; the bar's unit if they're mixed. */
export function plateUnitOf(eq: Equipment): Unit {
  const units = new Set(eq.plates.filter((p) => p.available).map((p) => p.unit));
  return units.size === 1 ? [...units][0] : eq.barUnit;
}

const REST_ROWS: [keyof RestTimes, string][] = [
  ['light', 'Light warm-ups'],
  ['heavy', 'Heavy warm-ups'],
  ['work', 'Working sets'],
  ['heavyWork', 'Heavy sets (1–3 reps)'],
  ['attempt', 'Max attempts'],
];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Setup({ initial, firstRun, onSave }: Props) {
  // The discipline is chosen in the Lifter Profile; Setup keeps it as it is.
  const sport = initial.sport;
  const [eq, setEq] = useState<Equipment>(initial.equipment);
  const [rest, setRest] = useState<RestTimes>(restTimes(initial));
  const [plateUnit, setPlateUnit] = useState<Unit | null>(firstRun ? null : plateUnitOf(initial.equipment));

  const isStdBar = BARS.some((b) => b.weight === eq.barWeight && b.unit === eq.barUnit);
  const [customBar, setCustomBar] = useState(!isStdBar);

  const toggle = (spec: PlateSpec) =>
    setEq({
      ...eq,
      plates: eq.plates.map((p) => (plateId(p) === plateId(spec) ? { ...p, available: !p.available } : p)),
    });

  const owned = eq.plates.some((p) => p.available);
  const ready = plateUnit !== null && owned;

  return (
    <div className="screen">
      <h1 className="title">Setup</h1>

      <section className="card">
        <h2 className="label">Measurement Type</h2>
        <div className="segmented">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              className={plateUnit === p.id ? 'on' : ''}
              aria-pressed={plateUnit === p.id}
              onClick={() => {
                if (plateUnit === p.id) return;
                setPlateUnit(p.id as Unit);
                setEq({ ...p.equipment, collars: eq.collars });
                setCustomBar(false);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {plateUnit && (
        <section className="card" key={plateUnit}>
          <h2 className="label">Plates Available</h2>
          <div className="tiles two">
            {eq.plates
              .filter((p) => p.unit === plateUnit)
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
        </section>
      )}

      <section className="card">
        <h2 className="label">Bar</h2>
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
                  setEq({ ...eq, barWeight: b.weight, barUnit: b.unit });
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
              onChange={(e) => setEq({ ...eq, barWeight: Number(e.target.value) || 0 })}
              autoFocus
            />
            <UnitToggle unit={eq.barUnit} onChange={(barUnit) => setEq({ ...eq, barUnit })} />
          </div>
        ) : (
          <button className="link" onClick={() => setCustomBar(true)}>
            Different Bar Weight
          </button>
        )}
      </section>

      <section className="card">
        <h2 className="label">Collars</h2>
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
                onClick={() => !on && setEq({ ...eq, collars: defaultCollars(c.type) })}
              >
                <CollarIcon type={c.type} />
                <span className="tile-name">{c.short}</span>
                <small>{c.type === 'none' ? '—' : formatWeight(toKg(shown.weight, shown.unit), shown.unit)}</small>
              </button>
            );
          })}
        </div>
        {eq.collars.type !== 'none' && (
          <p className="hint">
            The pair adds {formatWeight(collarsKg(eq.collars), eq.collars.unit)} to every total.
          </p>
        )}
      </section>

      <section className="card">
        <h2 className="label">Rest Times</h2>
        <p className="hint">The timer suggests these after each set. You can always change it on the day.</p>
        <ul className="rest-list">
          {REST_ROWS.map(([key, name]) => (
            <li key={key} className="rest-row">
              <span>{name}</span>
              <span className="stepper">
                <button aria-label={`Shorter rest, ${name}`} onClick={() => setRest({ ...rest, [key]: Math.max(15, rest[key] - 15) })}>
                  −
                </button>
                <output>{clock(rest[key])}</output>
                <button aria-label={`Longer rest, ${name}`} onClick={() => setRest({ ...rest, [key]: Math.min(900, rest[key] + 15) })}>
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="footer">
        <button className="primary" disabled={!ready} onClick={() => onSave({ ...initial, sport, equipment: eq, rest })}>
          {plateUnit === null ? 'Choose Pounds or Kilos' : owned ? 'Save' : 'Turn On at Least One Plate'}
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
