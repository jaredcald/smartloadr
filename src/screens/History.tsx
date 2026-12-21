import { useRef, useState } from 'react';
import { Results, when } from '../components/Results';
import { type Run, summarize } from '../engine/run';
import { type Backup, checkBackup, makeBackup } from '../storage';

interface Props {
  history: Run[];
  /** Replace setup, profile and history with a checked backup. */
  onRestore: (backup: Backup) => void;
}

export function History({ history, onRestore }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const exportBackup = () => {
    const now = new Date();
    const blob = new Blob([JSON.stringify(makeBackup(now), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `smartloadr-backup-${now.toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage({ error: false, text: 'Backup saved to your downloads.' });
  };

  const importBackup = async (f: File) => {
    try {
      const result = checkBackup(JSON.parse(await f.text()));
      if (!result.ok) return setMessage({ error: true, text: result.reason });
      const n = result.backup.history.length;
      const workouts = `${n} ${n === 1 ? 'workout' : 'workouts'}`;
      if (!window.confirm(`Replace your setup, profile and history with this backup (${workouts})?`)) return;
      onRestore(result.backup);
      setMessage({ error: false, text: 'Backup restored.' });
    } catch {
      setMessage({ error: true, text: "That file couldn't be read." });
    }
  };

  return (
    <div className="screen">
      <h1 className="title">History</h1>

      {history.length === 0 && <p className="hint">Finished workouts appear here.</p>}
      <ol className="history">
        {history.map((run) => {
          const sums = summarize(run);
          const tops = sums.flatMap((s) => s.tops);
          const made = tops.filter((t) => t.status === 'done').length;
          const isOpen = open === run.id;
          return (
            <li key={run.id} className="card history-item">
              <button className="history-main" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : run.id)}>
                <span className="history-lifts">{run.exercises.map((e) => e.lift).join(' · ')}</span>
                <span className="hint">
                  {when(run.startedAt, run.finishedAt)} · {made} of {tops.length} made
                </span>
              </button>
              {isOpen && sums.map((s, i) => <Results key={i} summary={s} title={sums.length > 1} />)}
            </li>
          );
        })}
      </ol>

      <section className="card">
        <h2 className="label">Backup</h2>
        <p className="hint">Your setup, profile and history, as one file. Keep it somewhere safe or move it to a new phone.</p>
        <div className="row gap">
          <button className="secondary grow" onClick={exportBackup}>
            Export
          </button>
          <button className="secondary grow" onClick={() => file.current?.click()}>
            Import
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void importBackup(f);
          }}
        />
        {message && (
          <p className={message.error ? 'error' : 'hint'} role={message.error ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
      </section>
    </div>
  );
}
