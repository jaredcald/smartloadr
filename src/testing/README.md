# Test lifters

Two typical lifters for testing SmartLoadr, defined in `lifters.ts`. The numbers are made up but plausible, not norms.

| | Average powerlifter | Average Olympic lifter |
|---|---|---|
| Discipline | Powerlifting | Olympic Lifting |
| About | 29, 185 lb | 26, 81 kg |
| Bar and collars | 45 lb bar, no collars | 20 kg bar, spring clips |
| Plates | 45, 35, 25, 10, 5, 2.5 lb | 25 to 0.5 kg, change plates included |
| Maxes | Squat 365, Bench 245, Deadlift 455 lb | Snatch 100, C&J 125, Clean 130, Jerk 128, Front Squat 150, Back Squat 175, Clean Pull 130 kg |

## Sessions

**Powerlifter (lb)**

| Session | Working sets | Expected tops |
|---|---|---|
| Squat volume | 3 × 5 @ 295 | 295 |
| Bench heavy triples | 5 × 3 @ 80% | 195 |
| Deadlift top set then back-off | 1 × 3 @ 405, 2 × 5 @ 365 | 405, 365 |
| Squat max day | goal 375 | 325, 350, 375 |
| Light bench technique | 2 × 8 @ 135 | 135 |

**Olympic lifter (kg, spring clips add 0.2 kg)**

| Session | Working sets | Expected tops |
|---|---|---|
| Snatch singles | 5 × 1 @ 85% | 85.2 |
| Clean & Jerk wave | 2 × 1 @ 80%, 2 × 1 @ 85% | 100.2, 106.2 |
| Back squat | 5 × 3 @ 140 | 140.2 |
| Clean pulls | 3 × 3 @ 110% | 143.2 |
| Snatch max day | goal 102 | 93.2, 97.2, 102.2 |

## What the tests check

`lifters.test.ts` builds every session and checks that:
- the ladder passes full validation
- the empty bar appears only where it should
- the warm-up count is in range
- working loads and attempts are exactly as expected
- sets and reps are untouched
- warm-ups climb
- only the gym's own plates are used

Run them with `npx vitest run src/testing`.

## Loading a lifter in the app

While running the dev server, open:
- `http://localhost:5173/?lifter=powerlifter`
- `http://localhost:5173/?lifter=olympic`

This **replaces** the Setup and Lifter Profile saved in that browser. It only works in development and is left out of the built app.

## Adding a lifter or session

Add a `TestSession` to a lifter's `sessions`, or a new `TestLifter` to `TEST_LIFTERS`. Give each session:
- `work` (sets, reps, and a `weight` or a `percent` of the lift's max), or `maxGoal` for a max day
- an `expect` block

The tests pick new entries up automatically.
