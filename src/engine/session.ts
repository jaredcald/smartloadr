import type { Step } from './ladder';

/*
 * A session in progress. The generated ladder is a suggestion: the lifter can
 * skip, repeat, edit, add or remove steps without losing what's been done.
 */

export type StepStatus = 'todo' | 'done' | 'skipped' | 'missed';

export interface Progress {
  steps: Step[];
  status: StepStatus[];
}

export function startProgress(steps: Step[]): Progress {
  return { steps, status: steps.map(() => 'todo') };
}

const set = (p: Progress, i: number, s: StepStatus): Progress => ({
  steps: p.steps,
  status: p.status.map((x, j) => (j === i ? s : x)),
});

export const complete = (p: Progress, i: number) => set(p, i, 'done');
export const skip = (p: Progress, i: number) => set(p, i, 'skipped');
export const miss = (p: Progress, i: number) => set(p, i, 'missed');

/** The next step still to do, or -1 when the session is finished. */
export function nextStep(p: Progress): number {
  return p.status.indexOf('todo');
}

export function editStep(p: Progress, i: number, patch: Partial<Step>): Progress {
  return { steps: p.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)), status: p.status };
}

/** Adds `step` after index `after`, still to do. */
export function insertStep(p: Progress, after: number, step: Step): Progress {
  return {
    steps: [...p.steps.slice(0, after + 1), step, ...p.steps.slice(after + 1)],
    status: [...p.status.slice(0, after + 1), 'todo', ...p.status.slice(after + 1)],
  };
}

export const repeatStep = (p: Progress, i: number) => insertStep(p, i, p.steps[i]);

export function removeStep(p: Progress, i: number): Progress {
  return { steps: p.steps.filter((_, j) => j !== i), status: p.status.filter((_, j) => j !== i) };
}
