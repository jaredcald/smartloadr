import type { ExerciseSummary } from '../engine/run';
import { spokenWeight } from '../engine/units';

const MARK = { done: '✓', missed: '✗', skipped: '–', todo: '–' } as const;
const WORD = { done: 'Made', missed: 'Missed', skipped: 'Skipped', todo: 'Not done' } as const;

/** One exercise's working sets or attempts, with ✓ / ✗ marks. */
export function Results({ summary, title = true }: { summary: ExerciseSummary; title?: boolean }) {
  const { lift, unit, tops, warmupsDone } = summary;
  return (
    <div className="results">
      {title && <h3 className="results-lift">{lift}</h3>}
      <ol className="results-list">
        {tops.map((s) => (
          <li key={s.id} className={`result ${s.status}`}>
            <span className="result-mark" aria-label={WORD[s.status]}>
              {MARK[s.status]}
            </span>
            <span className="result-what">
              {s.step.kind === 'attempt' ? s.step.label : s.setsTotal > 1 ? `Set ${s.setNo}` : 'Working'}
            </span>
            <span className="result-load">
              {spokenWeight(s.step.load.totalKg, unit, false)} × {s.step.reps}
            </span>
          </li>
        ))}
      </ol>
      <p className="hint">
        {warmupsDone} warm-up {warmupsDone === 1 ? 'set' : 'sets'}
      </p>
    </div>
  );
}

/** "Sat 20 Dec · 52 min" */
export function when(startedAt: number, finishedAt?: number): string {
  const d = new Date(startedAt);
  const day = d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  if (!finishedAt) return day;
  const min = Math.max(1, Math.round((finishedAt - startedAt) / 60000));
  return `${day} · ${min} min`;
}
