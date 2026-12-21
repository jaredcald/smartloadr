import { useEffect, useRef, useState } from 'react';

/** Keeps the screen on while `active`, taking the lock again when the page comes back into view. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const take = async () => {
      try {
        if (document.visibilityState === 'visible' && !cancelled) lock = await navigator.wakeLock.request('screen');
      } catch {
        // Not allowed (e.g. low battery): the timer still works, the screen may dim.
      }
    };
    void take();
    const onVisible = () => void take();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}

/** The current time, updated every `ms` while `running`. */
export function useNow(running: boolean, ms = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [running, ms]);
  return now;
}

let audio: AudioContext | null = null;

/** Call from a tap, so the browser lets the end-of-rest beep play later. */
export function primeSound(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

/** Two short beeps and a vibration, where the phone supports them. */
export function restDoneAlert(): void {
  navigator.vibrate?.([250, 120, 250]);
  if (!audio) return;
  const start = audio.currentTime;
  for (const offset of [0, 0.3]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.4, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.2);
    osc.connect(gain).connect(audio.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.22);
  }
}

/** Runs `fn` once each time `key` reaches `when` (e.g. once per rest when it hits zero). */
export function useOnceWhen(when: boolean, key: string | number | null, fn: () => void): void {
  const done = useRef<string | number | null>(null);
  useEffect(() => {
    if (when && key !== null && done.current !== key) {
      done.current = key;
      fn();
    }
  }, [when, key, fn]);
}
