import { useState } from 'react';
import { Results, when } from '../components/Results';
import type { Profile } from '../engine/maxes';
import { type Run, newMaxes, summarize } from '../engine/run';
import { formatWeight } from '../engine/units';

interface Props {
  run: Run;
  profile: Profile;
  onSaveMax: (lift: string, kg: number, unit: 'kg' | 'lb') => void;
  onDone: () => void;
}

export function Summary({ run, profile, onSaveMax, onDone }: Props) {
  // Worked out once, against the maxes saved before this workout.
  const [offers] = useState(() => newMaxes(run, profile));
  const [saved, setSaved] = useState<string[]>([]);

  return (
    <div className="screen">
      <h1 className="title">Workout Done</h1>
      <p className="sub">{when(run.startedAt, run.finishedAt)}</p>

      {offers.map((m) => (
        <section key={m.lift} className="card new-max">
          <h2 className="section-title">New {m.lift} Max</h2>
          <p className="max-note">
            <b>{formatWeight(m.kg, m.unit)}</b>
            {m.previousKg !== undefined && ` · was ${formatWeight(m.previousKg, m.unit)}`}
          </p>
          {saved.includes(m.lift) ? (
            <p className="hint">Saved to your profile.</p>
          ) : (
            <button
              className="secondary"
              onClick={() => {
                onSaveMax(m.lift, m.kg, m.unit);
                setSaved((s) => [...s, m.lift]);
              }}
            >
              Save as My Max
            </button>
          )}
        </section>
      ))}

      {summarize(run).map((s, i) => (
        <section key={i} className="card">
          <Results summary={s} />
        </section>
      ))}

      <div className="footer">
        <button className="primary" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
