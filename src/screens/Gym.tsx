import { useCallback } from 'react';
import { Barbell } from '../components/Barbell';
import { changeText } from '../engine/plateTransitions';
import {
  type MissResolution,
  type Run,
  adjustRest,
  currentIndex,
  endRest,
  mark,
  resolveMiss,
  restLeft,
  retryKg,
  skipCurrent,
  undo,
} from '../engine/run';
import { noticeableDiff, otherUnit, spoken, spokenWeight } from '../engine/units';
import { perSideText } from '../format';
import { primeSound, restDoneAlert, useNow, useOnceWhen, useWakeLock } from '../hooks/gym';
import { type Settings, restTimes } from '../storage';

interface Props {
  run: Run;
  settings: Settings;
  /** Every change is passed up and saved at once. */
  onChange: (run: Run) => void;
  onEnd: () => void;
}

const KIND: Record<string, string> = {
  bar: 'Empty Bar',
  'warmup-light': 'Warm-Up',
  'warmup-heavy': 'Warm-Up',
  working: 'Working',
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Gym({ run, settings, onChange, onEnd }: Props) {
  useWakeLock(true);
  const i = currentIndex(run);
  const resting = run.rest !== null;
  const now = useNow(resting);
  const left = restLeft(run, now);
  useOnceWhen(resting && left === 0, run.rest?.from ?? null, useCallback(restDoneAlert, []));

  if (i === -1) return null;
  const set = run.sets[i];
  const ex = run.exercises[set.ex];
  const step = set.step;
  const unit = ex.unit;
  const exSets = run.sets.filter((s) => s.ex === set.ex);
  const position = exSets.indexOf(set) + 1;
  const change = position > 1 ? changeText(step.change) : null;
  const diff = step.kind === 'working' || step.kind === 'attempt' ? noticeableDiff(step.load.totalKg, step.targetKg, unit) : null;
  const pending = run.pendingMiss !== null ? run.sets.find((s) => s.id === run.pendingMiss)! : null;
  const marked = run.sets.some((s) => s.status !== 'todo');

  const tap = (result: 'done' | 'missed') => {
    primeSound();
    onChange(mark(run, result, Date.now(), restTimes(settings)));
  };
  const resolve = (how: MissResolution) => onChange(resolveMiss(run, how));

  return (
    <div className="screen gym">
      <header className="gym-head">
        <p className="gym-ex">
          <b>{ex.lift}</b>
          {run.exercises.length > 1 && ` · Exercise ${set.ex + 1} of ${run.exercises.length}`}
        </p>
        <p className="hint">
          {position} of {exSets.length}
        </p>
      </header>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={exSets.length} aria-valuenow={position - 1}>
        <span style={{ width: `${((position - 1) / exSets.length) * 100}%` }} />
      </div>

      {resting && (
        <section className={`card rest ${left === 0 ? 'up' : ''}`} aria-live="polite">
          <div>
            <h2 className="label">{left === 0 ? 'Rest Done' : 'Rest'}</h2>
            <p className="rest-time">{left === 0 ? 'Go' : clock(left)}</p>
          </div>
          <div className="rest-buttons">
            <button onClick={() => onChange(adjustRest(run, -30, Date.now()))} aria-label="30 seconds less">
              −30 s
            </button>
            <button onClick={() => onChange(adjustRest(run, 30, Date.now()))} aria-label="30 seconds more">
              +30 s
            </button>
            <button onClick={() => onChange(endRest(run))}>{left === 0 ? 'Hide' : 'Skip'}</button>
          </div>
        </section>
      )}

      {pending ? (
        <section className="card miss" role="dialog" aria-label="Missed attempt">
          <h2 className="section-title">Missed {pending.step.label}</h2>
          <p className="hint">What next? Nothing changes until you choose.</p>
          <button className="choice" onClick={() => resolve('repeat')}>
            Repeat <b>{spokenWeight(retryKg(run, pending.id, 'repeat'), unit, false)}</b>
          </button>
          <button className="choice" onClick={() => resolve('lower')}>
            Lower to <b>{spokenWeight(retryKg(run, pending.id, 'lower'), unit, false)}</b>
          </button>
          <button className="choice" onClick={() => resolve('keep')}>
            Keep the Plan
          </button>
          <button className="choice" onClick={() => resolve('end')}>
            End {ex.lift}
          </button>
        </section>
      ) : (
        <section className={`card gym-step ${step.kind === 'working' || step.kind === 'attempt' ? 'top' : ''}`}>
          <span className="step-kind">
            {step.kind === 'attempt' ? step.label : KIND[step.kind]}
            {set.setsTotal > 1 && ` · Set ${set.setNo} of ${set.setsTotal}`}
          </span>
          <div className="gym-weight-row">
            <p className="gym-weight">
              {spokenWeight(step.load.totalKg, unit, false)}
              {spoken(step.load.totalKg, unit).approx && <small> ({spokenWeight(step.load.totalKg, otherUnit(unit))})</small>}
            </p>
            <p className="gym-reps">× {step.reps}</p>
          </div>
          <Barbell plates={step.load.perSide} sport={ex.input.sport} collar={run.equipment.collars.type} />
          <p className="gym-plates">{step.load.perSide.length ? `Per Side: ${perSideText(step.load.perSide)}` : 'No plates'}</p>
          {change && <p className="step-change">{change}</p>}
          {diff && <p className="hint">{diff} what was asked for</p>}
        </section>
      )}

      <div className="gym-tools">
        <button className="ghost" disabled={!marked} onClick={() => onChange(undo(run))}>
          Undo
        </button>
        {!pending && (
          <button className="ghost" onClick={() => onChange(skipCurrent(run, Date.now()))}>
            Skip Set
          </button>
        )}
        <button className="ghost" onClick={onEnd}>
          End Workout
        </button>
      </div>

      {!pending && (
        <div className="footer gym-footer">
          <button className="secondary" onClick={() => tap('missed')}>
            Missed ✗
          </button>
          <button className="primary" onClick={() => tap('done')}>
            Done ✓
          </button>
        </div>
      )}
    </div>
  );
}
