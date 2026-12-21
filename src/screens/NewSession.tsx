import { useState } from 'react';
import { ALL_LIFTS, LIFTS, sportOfLift } from '../engine/defaults';
import { type SessionInput, workSets } from '../engine/ladder';
import { type Profile, maxKgFor } from '../engine/maxes';
import { type Unit, formatWeight, otherUnit, spokenWeight, toKg } from '../engine/units';
import type { Settings } from '../storage';
import { plateUnitOf } from './Setup';

interface Props {
  settings: Settings;
  profile: Profile;
  /** The last session built, to start from when coming back to edit it. */
  initial: SessionInput[] | null;
  onBuild: (exercises: SessionInput[]) => void;
  onOpenProfile: () => void;
  /** False until a profile is saved. Until then, every lift is offered in alphabetical order. */
  profileSaved: boolean;
}

/** How working sets are entered: a weight, a % of the lift's max, or a max out to a goal. */
type Mode = 'weight' | 'percent' | 'max';

const MODES: [Mode, string][] = [
  ['weight', 'Weight'],
  ['percent', '% of Max'],
  ['max', 'Max Out'],
];

/** One group of working sets as typed: a weight or a percentage, as text. */
interface Group {
  sets: number;
  reps: number;
  value: string;
}

/** One exercise as typed. In Max Out mode, the first group's value is the goal weight. */
interface Exercise {
  id: number;
  lift: string;
  custom: boolean;
  mode: Mode;
  groups: Group[];
}

const round = (n: number, places: number) => String(Math.round(n * 10 ** places) / 10 ** places);
let nextId = 1;

export function NewSession({ settings, profile, initial, onBuild, onOpenProfile, profileSaved }: Props) {
  const lifts = profileSaved ? LIFTS[settings.sport] : ALL_LIFTS;
  // Weights are entered in the unit of the plates chosen in Setup.
  const unit: Unit = plateUnitOf(settings.equipment);
  const maxOf = (lift: string) => maxKgFor(profile, lift);

  const fromInput = (s: SessionInput): Exercise => {
    const work = workSets(s);
    const mode: Mode = s.maxAttempt ? 'max' : work[0].percent !== undefined ? 'percent' : 'weight';
    return {
      id: nextId++,
      lift: s.lift,
      custom: !lifts.includes(s.lift),
      mode,
      groups: work.map((w) => ({
        sets: w.sets,
        reps: w.reps,
        value: w.percent !== undefined && !s.maxAttempt ? String(w.percent) : round(w.targetKg / toKg(1, unit), 2),
      })),
    };
  };
  const usable = initial?.filter((s) => !profileSaved || s.sport === settings.sport) ?? [];

  const [exercises, setExercises] = useState<Exercise[]>(() =>
    usable.length
      ? usable.map(fromInput)
      : [{ id: nextId++, lift: lifts[0], custom: false, mode: 'weight', groups: [{ sets: 3, reps: 5, value: '' }] }],
  );

  const kgOf = (ex: Exercise, value: string) =>
    ex.mode === 'percent' ? ((maxOf(ex.lift) ?? 0) * Number(value)) / 100 : toKg(Number(value), unit);
  const shownGroups = (ex: Exercise) => (ex.mode === 'max' ? ex.groups.slice(0, 1) : ex.groups);
  const needsMax = (ex: Exercise) => ex.mode === 'percent' && maxOf(ex.lift) === undefined;
  const ready = (ex: Exercise) =>
    ex.lift.trim() !== '' && !needsMax(ex) && shownGroups(ex).every((g) => Number(g.value) > 0);
  const valid = exercises.every(ready);

  const change = (id: number, patch: (ex: Exercise) => Partial<Exercise>) =>
    setExercises((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch(x) } : x)));

  /** Switch mode, converting anything already typed so the weight stays the same. */
  const switchMode = (ex: Exercise, next: Mode) => {
    if (next === ex.mode) return;
    const max = maxOf(ex.lift);
    const groups = ex.groups.map((g) => {
      if (!(Number(g.value) > 0)) return g;
      if (ex.mode === 'percent' && max === undefined) return { ...g, value: '' };
      const kg = kgOf(ex, g.value);
      if (next === 'percent') return { ...g, value: max ? round((kg / max) * 100, 1) : '' };
      return { ...g, value: round(kg / toKg(1, unit), 2) };
    });
    change(ex.id, () => ({ mode: next, groups }));
  };

  /**
   * A new exercise copies the last one's set-up on the next lift. For example,
   * 90% of the snatch becomes 90% of the clean & jerk.
   */
  const addExercise = () => {
    const last = exercises.at(-1)!;
    const used = new Set(exercises.map((x) => x.lift));
    const from = lifts.indexOf(last.lift);
    const lift =
      [...lifts.slice(from + 1), ...lifts.slice(0, Math.max(from, 0))].find((l) => !used.has(l)) ?? lifts[0];
    const copy = last.mode === 'weight' ? last.groups.map((g) => ({ ...g, value: '' })) : last.groups.map((g) => ({ ...g }));
    setExercises((xs) => [...xs, { id: nextId++, lift, custom: false, mode: last.mode, groups: copy }]);
  };

  const build = () => {
    onBuild(
      exercises.map((ex) => {
        const lift = ex.lift.trim();
        const max = maxOf(lift);
        const maxOut = ex.mode === 'max';
        const work = shownGroups(ex).map((g) => ({
          sets: maxOut ? 1 : g.sets,
          reps: maxOut ? 1 : g.reps,
          targetKg: kgOf(ex, g.value),
          percent: ex.mode === 'percent' ? Number(g.value) : undefined,
        }));
        return {
          // With every lift on offer, warm-ups follow the lift's own sport.
          sport: profileSaved ? settings.sport : sportOfLift(lift, settings.sport),
          lift,
          targetKg: work[0].targetKg,
          planUnit: unit,
          percent: work[0].percent,
          reps: work[0].reps,
          sets: work[0].sets,
          maxAttempt: maxOut,
          work: maxOut ? undefined : work,
          // This lift's own saved max: sets warm-up intensity and, for a max out, the opener and 2nd.
          maxKg: max,
        };
      }),
    );
  };

  return (
    <div className="screen">
      <h1 className="title">New Session</h1>

      {exercises.map((ex, n) => {
        const max = maxOf(ex.lift.trim());
        const groups = shownGroups(ex);
        const maxOut = ex.mode === 'max';
        return (
          <section key={ex.id} className="card exercise">
            {exercises.length > 1 && (
              <div className="label-row">
                <h2 className="label">Exercise {n + 1}</h2>
                <button
                  className="remove small"
                  aria-label={`Remove exercise ${n + 1}`}
                  onClick={() => setExercises((xs) => xs.filter((x) => x.id !== ex.id))}
                >
                  ✕
                </button>
              </div>
            )}

            <div className="chips" role="group" aria-label={`Lift, exercise ${n + 1}`}>
              {lifts.map((l) => (
                <button
                  key={l}
                  className={`chip ${!ex.custom && ex.lift === l ? 'on' : ''}`}
                  onClick={() => change(ex.id, () => ({ custom: false, lift: l }))}
                >
                  {l}
                </button>
              ))}
              <button
                className={`chip ${ex.custom ? 'on' : ''}`}
                onClick={() => change(ex.id, () => ({ custom: true, lift: '' }))}
              >
                Other
              </button>
            </div>
            {ex.custom && (
              <input
                className="input wide"
                placeholder="e.g. Pause Squat"
                value={ex.lift}
                onChange={(e) => change(ex.id, () => ({ lift: e.target.value }))}
                autoFocus
              />
            )}
            {max !== undefined && (
              <p className="max-note">
                Your max: <b>{formatWeight(max, profile.maxes[ex.lift.trim()].unit)}</b>
              </p>
            )}

            <div className="segmented mode" role="group" aria-label={`Working sets, exercise ${n + 1}`}>
              {MODES.map(([m, name]) => (
                <button key={m} className={ex.mode === m ? 'on' : ''} onClick={() => switchMode(ex, m)}>
                  {name}
                </button>
              ))}
            </div>
            {needsMax(ex) && (
              <p className="error" role="alert">
                {ex.lift.trim() ? (
                  <>
                    Add a {ex.lift.trim()} max in{' '}
                    <button className="inline-link" onClick={onOpenProfile}>
                      Profile
                    </button>{' '}
                    first.
                  </>
                ) : (
                  'Choose a lift first.'
                )}
              </p>
            )}

            <ol className="work-list">
              {groups.map((g, i) => {
                const kg = kgOf(ex, g.value);
                const filled = Number(g.value) > 0;
                const pct = ex.mode === 'percent';
                const setGroup = (patch: Partial<Group>) =>
                  change(ex.id, (x) => ({ groups: x.groups.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
                return (
                  <li key={i} className="work-row">
                    {maxOut && <h3 className="label">Goal Weight</h3>}
                    <div className="row gap">
                      <input
                        className="input big"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        placeholder="0"
                        aria-label={maxOut ? 'Goal weight' : pct ? `Percentage of max, set ${i + 1}` : `Weight, set ${i + 1}`}
                        value={g.value}
                        onChange={(e) => setGroup({ value: e.target.value })}
                      />
                      <span className="work-unit">{pct ? '%' : unit}</span>
                      {groups.length > 1 && (
                        <button
                          className="remove"
                          aria-label={`Remove set ${i + 1}`}
                          onClick={() => change(ex.id, (x) => ({ groups: x.groups.filter((_, j) => j !== i) }))}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {!maxOut && (
                      <div className="work-counts">
                        <Counter label="Sets" value={g.sets} min={1} max={20} onChange={(v) => setGroup({ sets: v })} />
                        <span className="times">×</span>
                        <Counter label="Reps" value={g.reps} min={1} max={30} onChange={(v) => setGroup({ reps: v })} />
                      </div>
                    )}
                    {filled && !needsMax(ex) && (
                      <p className="hint">
                        {pct ? (
                          <>
                            <b className="strong">{spokenWeight(kg, unit, false)}</b> ({spokenWeight(kg, otherUnit(unit))})
                          </>
                        ) : (
                          <>
                            {spokenWeight(kg, otherUnit(unit))}
                            {max !== undefined && ` · ${Math.round((kg / max) * 100)}% of your max`}
                          </>
                        )}
                      </p>
                    )}
                    {maxOut && max === undefined && ex.lift.trim() !== '' && (
                      <p className="hint">No {ex.lift.trim()} max saved: the opener and 2nd are set from your goal.</p>
                    )}
                  </li>
                );
              })}
            </ol>

            {!maxOut && (
              <button
                className="add-row"
                onClick={() =>
                  change(ex.id, (x) => {
                    const lastReps = x.groups.at(-1)!.reps;
                    return { groups: [...x.groups, { sets: 1, reps: lastReps, value: '' }] };
                  })
                }
              >
                + Add Set
              </button>
            )}
          </section>
        );
      })}

      <button className="add-set" onClick={addExercise}>
        + Add Exercise
      </button>

      <div className="footer">
        <button className="primary" disabled={!valid} onClick={build}>
          Build Warm-Up
        </button>
      </div>
    </div>
  );
}

function Counter(props: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const { label, value, min, max, onChange } = props;
  return (
    <div className="counter">
      <h3 className="label">{label}</h3>
      <span className="stepper">
        <button aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </button>
        <output>{value}</output>
        <button aria-label={`More ${label.toLowerCase()}`} onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </button>
      </span>
    </div>
  );
}
