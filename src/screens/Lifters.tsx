import { useState } from 'react';
import { Logo } from '../components/Logo';
import { SPORT_NAMES } from '../engine/defaults';
import { type Lifter, checkPin, summarizeLifter } from '../lifters';

interface Props {
  lifters: Lifter[];
  onEnter: (lifter: Lifter) => void;
  /** Missing once the phone has its lifter: SmartLoadr is for one lifter. */
  onAdd?: () => void;
}

/** "Who's lifting?": everyone on this phone, each with their own setup and history. */
export function Lifters({ lifters, onEnter, onAdd }: Props) {
  const [locked, setLocked] = useState<Lifter | null>(null);

  if (locked) return <PinPad lifter={locked} onUnlock={() => onEnter(locked)} onCancel={() => setLocked(null)} />;

  return (
    <div className="screen login">
      <div className="login-logo">
        <Logo />
      </div>
      <h1 className="title center">{lifters.length === 1 ? 'Welcome back' : 'Who’s lifting?'}</h1>

      <ul className="lifter-list">
        {lifters.map((l) => {
          const s = summarizeLifter(l.id);
          let activity: string | null = null;
          if (s.inProgress) activity = 'Workout in progress';
          else if (s.lastWorkout) activity = `Last lifted ${shortDate(s.lastWorkout)}`;
          const details = [s.sport ? SPORT_NAMES[s.sport] : null, activity].filter(Boolean);
          return (
            <li key={l.id}>
              <button className="lifter-card" onClick={() => (l.pinHash ? setLocked(l) : onEnter(l))}>
                <span className="avatar" aria-hidden>
                  {initials(l.name)}
                </span>
                <span className="lifter-text">
                  <span className="lifter-name">{l.name}</span>
                  {details.length > 0 && <span className="hint">{details.join(' · ')}</span>}
                </span>
                {l.pinHash && (
                  <svg className="lock" viewBox="0 0 16 16" role="img" aria-label="PIN required">
                    <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />
                    <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {onAdd && (
        <button className="add-set" onClick={onAdd}>
          + Add Lifter
        </button>
      )}
      <p className="hint center">Everything is saved on this phone.</p>
    </div>
  );
}

/** "Dec 21" in the phone's own date style. */
function shortDate(time: number): string {
  return new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts.at(-1)![0] : '')).toUpperCase();
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

/** Four-digit PIN entry. Checks as soon as the fourth digit is in. */
export function PinPad({
  lifter,
  title,
  onUnlock,
  onCancel,
  onSet,
}: {
  lifter?: Lifter;
  title?: string;
  onUnlock?: () => void;
  onCancel: () => void;
  /** Setting a new PIN instead of checking one. */
  onSet?: (pin: string) => void;
}) {
  const [pin, setPin] = useState('');
  const [wrong, setWrong] = useState(false);

  const press = async (k: string) => {
    if (k === '⌫') return setPin((p) => p.slice(0, -1));
    if (!k || pin.length >= 4) return;
    const next = pin + k;
    setPin(next);
    setWrong(false);
    if (next.length < 4) return;
    if (onSet) return onSet(next);
    if (lifter && (await checkPin(lifter, next))) onUnlock?.();
    else {
      setWrong(true);
      setTimeout(() => setPin(''), 350);
    }
  };

  return (
    <div className="screen pin-screen">
      {lifter && (
        <span className="avatar big" aria-hidden>
          {initials(lifter.name)}
        </span>
      )}
      <h1 className="title center">{title ?? lifter?.name}</h1>
      <p className={wrong ? 'error center' : 'hint center'} role={wrong ? 'alert' : undefined}>
        {wrong ? 'Wrong PIN. Try again.' : onSet ? 'Choose 4 digits' : 'Enter your PIN'}
      </p>
      <div className={`pin-dots ${wrong ? 'shake' : ''}`} aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i < pin.length ? 'on' : ''} />
        ))}
      </div>
      <div className="pin-keys">
        {KEYS.map((k, i) =>
          k ? (
            <button key={i} onClick={() => void press(k)} aria-label={k === '⌫' ? 'Delete' : k}>
              {k}
            </button>
          ) : (
            <span key={i} />
          ),
        )}
      </div>
      <button className="ghost" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
