# SmartLoadr — v1 Plan

*Drafted 2026-12-20 · updated with name, rest timer and colours*

## What it does

You enter a lift, a working weight, reps and sets. The app builds a warm-up ladder up to that weight and shows exactly what to load at each step, with a picture of the bar and one short line of text. In the gym it walks you through one step at a time, and you mark each set pass or fail.

**For:** powerlifters and Olympic lifters first, then anyone who trains with a barbell.

## Platform and tech

- **A web app you add to your phone's home screen** (a PWA). It works on iPhone and Android and costs nothing.
- **Built with React + TypeScript** so the code can move to a React Native/Expo app-store app later.
- **Data is saved on the phone** (browser storage), with an **Export / Import backup** button. No accounts in v1.
- **Works offline** once it's installed.

## Modes

| | Powerlifting | Olympic lifting |
|---|---|---|
| Lifts | Squat, bench, deadlift (+ variations) | Snatch, clean & jerk (+ squats, pulls, presses) |
| Default plates | Steel plates, lb | Bumper plates, kg |
| Default bar | 45 lb / 20 kg | 20 kg / 15 kg |
| Warm-up style | Fewer reps, bigger early jumps | Mostly singles/doubles near the top, light technique work |

Each mode has a normal training session and a **Max attempt** session.

## Units: lb and kg work together

- Every weight is shown in **both units**.
- **You can plan in one unit and load in the other.** Example: target 140 kg, gym has only lb plates → "Load 310 lb = 140.61 kg (0.61 kg over)". (With 2.5 lb as the smallest plate, lb loads go up in 5 lb steps, so 140 kg exactly isn't possible.)
- Exact conversion is used: 1 lb = 0.45359237 kg. **A 55 lb plate is 24.95 kg, not 25.** The app shows the gap.
- If the exact target can't be loaded with your plates, the app picks the closest weight it can load and shows the difference.

## Equipment setup (one-time, editable)

- **Bar:** 20 kg, 45 lb, 15 kg, 35 lb, or a custom weight.
- **Plates your gym has:** tap each plate on or off. No counts: the app assumes there are enough of each.
  - lb: 1.25, 2.5, 5, 10, 25, 35, 45, 55
  - kg: 0.5, 1, 1.25, 1.5, 2, 2.5, 5, 10, 15, 20, 25
  - Every lb plate has its own colour, and swatches are sized like the real plate, so similar weights (e.g. 55 and 5 lb) are easy to tell apart.
  - A mix of lb and kg plates is allowed.
- **Collars (own section):** pick one type. Both collars are counted in every total. Typical weights per collar, editable because brands vary:
  - No collars: 0
  - Spring clips: 0.1 kg
  - Plastic clamps: 0.15 kg
  - Metal lever collars: 0.5 kg
  - Competition collars: 2.5 kg (fixed)
- **Setup order:** sport, Start from (Pounds (lb) or Kilos (kg)), which shows only that unit's plates, then bar, then collars as icon tiles.

## Warm-up ladder logic

The number of steps and their size depend on the rep scheme:

| Working reps | Warm-up steps | Shape |
|---|---|---|
| 1–3 (heavy) | 5–6 | Smaller jumps, reps drop to singles near the top |
| 4–6 | 4 | Moderate jumps |
| 7+ | 3 | Few, larger jumps |

- Starts with the empty bar (×10 for powerlifting, ×5 technique work for Olympic lifting).
- Each step is rounded to the nearest weight your plates can make.
- Steps are spaced so the plate change between them is easy, avoiding a full strip and reload where possible.
- Warm-ups are rounded to clean jumps (5 kg, or 10 lb when planning in lb), so they don't need small change plates.
- **Max attempt mode:** warm-ups build to about 90% of the opener. After that come the attempts: an **opener** (≈91% of the target), a **second** (≈97%) and a **third** (your target). The opener and second attempt are rounded to meet-style jumps: 2.5 kg for powerlifting, 1 kg for Olympic lifting, 5 lb in lb. Editing attempts by hand comes with gym mode.

These percentages are starting values, to be tuned once you try the app.

## Screens

1. **Setup:** pick a mode and enter your equipment.
2. **New Session:** lift, a "Max Attempt" toggle, and **working sets as one or more groups** (e.g. 2 × 2 at 100 kg, then 3 × 1 at 110 kg). Each group's weight is entered either as a weight (kg or lb) or as a **% of your max** from your profile. Warm-ups build to the first group.
3. **Overview:** the whole ladder as a list. Each row has a small bar picture, the weight in both units, and reps × sets. A **Start** button begins gym mode.
4. **Gym mode:** one step per screen:
   - A large, to-scale bar picture with real plate colours (kg competition colours: red 25, blue 20, yellow 15, green 10, white 5; lb plates coloured by size).
   - One line of text: **"Per side: 45 · 25 · 10"**, plus the reps.
   - **Done ✓ / Missed ✗** buttons. Pressing either moves to the next step automatically.
   - Tapping a step shows more detail (totals in both units, the difference from the target).
   - **Rest timer:** starts on its own after you tap Done or Missed (see below).
5. **Summary:** what you did, with pass/fail marks. If a max attempt passed, it offers to update your stored max.
6. **Lifter profile (built):** your best single for each lift from the last 12 months, with the date and unit. Powerlifting and Olympic Lifting tabs, plus your own lifts. Dates older than a year are flagged and can't be saved. New session shows your max for the chosen lift and what % of it you're lifting.
7. **History:** past sessions and Export / Import.

### Gym-mode reliability

- **The screen stays awake** while in gym mode.
- **Every tap is saved right away.** If the phone locks, the tab closes, or the browser reloads, reopening the app goes back to the step you were on.

### Rest timer

- **It suggests a rest length based on the set you just did:**
  - Light warm-ups: about 1 minute.
  - Heavy warm-ups: 2 minutes.
  - Working sets: 3 minutes. Heavy sets of 1–3 reps: 3–5 minutes.
  - Max attempts: 5 minutes.
- It counts down on the gym-mode screen under the next step. When time is up, the phone **vibrates or beeps** as a reminder.
- It's only a suggestion: **Skip**, **+30 s** and **−30 s** buttons let you change it, and you can start the next set whenever you like.
- You can change the default rest lengths in Setup.
- If the page reloads mid-rest, the timer keeps the right time. It counts from when you finished the set.

## Look and feel

- **Colours inspired by Eleiko:** a minimal black-and-white base with a strong red accent, and plates in the standard competition colours. The app won't use Eleiko's name, logo or fonts.
- Clean, high-contrast, large touch targets: easy to read under gym lights and at arm's length.

## Not in v1 (later)

- Suggestions based on your history, such as adjusting future jumps, or offering a lighter weight to finish a working set after a missed rep.
- Automatic max updates and estimated maxes.
- Accounts and syncing across devices.
- App-store versions (React Native/Expo).
- Machines and dumbbells.

## Build order (target: 1–2 days)

**Day 1: the engine and the core screens**
1. Plate math: the plate solver, lb/kg conversion and rounding, with automated tests.
2. Warm-up ladder generator for both modes and max attempt mode, with tests.
3. Setup, New session and Overview screens, plus the bar picture.

**Day 2: the gym and saving**
4. Gym mode with keep-awake, resume and the rest timer.
5. Local saving, maxes and history, and export/import.
6. Install-to-home-screen support and offline use.
7. Put it online so you can open it on your phone. This needs a free hosting account; we'll pick one when we get there.

## Loading engine upgrade (done)

The engine now follows the loading-engine spec:
- Warm-ups by lift type and intensity.
- Practical rounding.
- Whole-ladder planning for fewest plate changes.
- Limited plate pairs and mixed kg/lb.
- Attempts set from the current max.
- Plate-change instructions on the Overview.
- 59 automated tests.

Sleeve length is not used in the app: the decision was that it doesn't matter. The engine can check fit, but nothing asks for sizes.

## Multi-exercise sessions (done)

- New Session takes several exercises. Each has Weight, % of Max or Max Out; Max Out replaced the Max Attempt checkbox.
- Add Exercise copies the last exercise's set-up onto the next lift.
- A later exercise gets a shorter warm-up when an earlier one warmed the same area: no empty bar, one warm-up fewer, and nothing below 50% of the work.
- What counts: Olympic lifts warm up Olympic lifts; any lower-body or Olympic lift warms up squats and pulls; presses only warm up presses. Squat → Snatch keeps the full warm-up, for technique.

## Day 2 (done except hosting)

- **Gym mode:** Start on the Overview walks through every set, so 3 × 5 is three sets to tick off.
  - Each set shows the weight, reps, bar picture, plates per side and the change from the last set, with Missed ✗ / Done ✓.
  - Also on the screen: Undo, Skip Set, End Workout.
  - The screen stays awake. Every tap is saved, and reopening the app returns to the set you were on.
- **Missed attempts:** choose Repeat, Lower (one meet-style jump), Keep the Plan, or End the lift. Nothing goes up on its own, and Undo removes a retry you added.
- **Rest timer:**
  - Starts after Done or Missed: light warm-ups 1:00, heavy warm-ups 2:00, working sets 3:00, sets of 1–3 reps 4:00, attempts 5:00.
  - −30 s / +30 s / Skip. It beeps and vibrates when time is up.
  - It keeps the right time through a reload. The lengths are editable under Rest Times in Setup.
- **Summary:** each working set or attempt marked ✓ / ✗ / skipped. A made max-out attempt above your saved max is offered as your new max (the attempt as called: 102 kg, not 102.2 kg with spring clips).
- **History:** finished workouts, newest first, tap to expand. Backup Export / Import (setup, profile and history in one file) is on the same screen.
- **Install and offline:** app icons, a manifest and a service worker. After the first visit the whole app works with no connection; a new version replaces the old cache on its own.

## Lifters and first-time setup (done)

- Opens on a logo splash, then a sign-in screen ("Welcome back") for the phone's lifter.
- One lifter per phone. Several lifters were built as a demo; phones that set up more than one keep them, but no more can be added. Several profiles are planned for a paid Coach plan.
- Optional 4-digit PIN per lifter. It is stored as a hash and only keeps others on the same phone out by accident; it is not security.
- A new lifter gets a 7-step setup: name (age and bodyweight optional), discipline, pounds or kilos and bar, plates, collars, maxes (optional), PIN (optional).
- Each lifter has their own settings, profile, history and workout in progress. Data saved before lifters existed becomes the first lifter.
- The Setup screen is gone from the menu. Profile shows the gym equipment with an Edit Plates & Equipment link, plus Change PIN and Remove lifter. The menu has Sign Out.
- Backup Export / Import covers the lifter who is signed in.

## Saved for a later day

Engine support is built and tested; each of these needs screens:
- Setup: warm-up style (Efficient, Standard, Conservative) and a Smart Rounding switch.
- Max Attempt: a Current Max field, editable for the day, instead of always using the Profile max.
- Overview: requested vs actual weight and the difference, in the expanded step.
- Gym mode: edit a set's weight or reps, and add or remove warm-up sets, on the day.
- Lift buttons for Power Snatch, Power Clean, Snatch Pull and Clean Pull. Typing them under Other already works.

Not built yet:
- Custom warm-up templates.
- Separate clean and jerk reps (e.g. 2 cleans + 1 jerk).
- Settings for leaving light collars out of totals, or keeping collars on the empty bar.

## Still open

- Whether to show variations (pause squat, close-grip bench, etc.) as separate lifts in v1, or just the main lifts.
