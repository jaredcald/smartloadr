import { useMemo, useState } from 'react';
import { Barbell } from '../components/Barbell';
import { type SessionInput, type Step, workSets } from '../engine/ladder';
import { planWorkout } from '../engine/workout';
import { changeText } from '../engine/plateTransitions';
import { formatWeight, otherUnit, spoken, spokenWeight } from '../engine/units';
import { perSideText } from '../format';
import type { Settings } from '../storage';

interface Props {
  settings: Settings;
  /** The session's exercises, in order. */
  inputs: SessionInput[];
  onEdit: () => void;
  onStart: () => void;
}

const KIND_LABEL: Record<Step['kind'], string> = {
  bar: 'Empty Bar',
  'warmup-light': 'Warm-Up',
  'warmup-heavy': 'Warm-Up',
  working: 'Working',
  attempt: 'Attempt',
};

export function Overview({ settings, inputs, onEdit, onStart }: Props) {
  const plans = useMemo(() => planWorkout(inputs, settings.equipment), [inputs, settings.equipment]);
  const [open, setOpen] = useState<string | null>(null);
  const single = inputs.length === 1;

  return (
    <div className="screen">
      <header className="session-head">
        <div>
          <h1 className="title">{single ? inputs[0].lift : 'Warm-Up Plan'}</h1>
          {single && <Summary input={inputs[0]} />}
        </div>
        <button className="ghost" onClick={onEdit}>
          Edit
        </button>
      </header>

      {inputs.map((input, ex) => {
        const { steps, note, primedBy } = plans[ex];
        const unit = input.planUnit;
        return (
          <section key={ex} className="exercise-plan" aria-label={input.lift}>
            {!single && (
              <div>
                <h2 className="section-title">{input.lift}</h2>
                <Summary input={input} />
                {primedBy && <p className="sub">Shorter warm-up: you're warm from {primedBy}.</p>}
              </div>
            )}
            {note && <p className="error" role="alert">{note}</p>}

            <ol className="ladder">
              {steps.map((step, i) => {
                const key = `${ex}-${i}`;
                const isTop = step.kind === 'working' || step.kind === 'attempt';
                return (
                  <li key={i} className={`step ${isTop ? 'top' : ''}`}>
                    <button className="step-main" onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key}>
                      <Barbell
                        plates={step.load.perSide}
                        sport={input.sport}
                        collar={settings.equipment.collars.type}
                        size="mini"
                      />
                      <div className="step-text">
                        <span className="step-kind">{step.kind === 'attempt' ? step.label : KIND_LABEL[step.kind]}</span>
                        <span className="step-weight">
                          {spokenWeight(step.load.totalKg, unit, false)}
                          {spoken(step.load.totalKg, unit).approx && (
                            <small> ({spokenWeight(step.load.totalKg, otherUnit(unit))})</small>
                          )}
                        </span>
                        <span className="step-plates">
                          {step.load.perSide.length ? `Per Side: ${perSideText(step.load.perSide)}` : 'No plates'}
                        </span>
                        {i > 0 && changeText(step.change) && <span className="step-change">{changeText(step.change)}</span>}
                      </div>
                      <span className="step-reps">{step.sets > 1 ? `${step.sets} × ${step.reps}` : `× ${step.reps}`}</span>
                    </button>
                    {open === key && (
                      <div className="step-detail">
                        <Barbell plates={step.load.perSide} sport={input.sport} collar={settings.equipment.collars.type} />
                        <dl>
                          <dt>Total</dt>
                          <dd>
                            {formatWeight(step.load.totalKg, unit)} / {formatWeight(step.load.totalKg, otherUnit(unit))}
                          </dd>
                        </dl>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      <div className="footer">
        <button className="primary" onClick={onStart}>
          Start
        </button>
      </div>
    </div>
  );
}

/** "3 × 5 @ 295 lb", or "Max Out · Goal 102 kg". */
function Summary({ input }: { input: SessionInput }) {
  const unit = input.planUnit;
  if (input.maxAttempt) return <p className="sub">Max Out · Goal {spokenWeight(input.targetKg, unit)}</p>;
  return (
    <>
      {workSets(input).map((w, i) => (
        <p key={i} className="sub">
          {w.sets} × {w.reps} @ {spokenWeight(w.targetKg, unit)}
          {w.percent !== undefined && ` (${w.percent}%)`}
        </p>
      ))}
    </>
  );
}
