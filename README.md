# SmartLoadr

Warm-up ladders and plate loading for barbell lifters. Enter your lift and working sets; SmartLoadr builds the warm-up, shows exactly which plates go on each side with a to-scale picture of the bar, and walks you through every set in the gym with a rest timer.

**Open it:** https://jaredcald.github.io/smartloadr/ — on your phone, use *Add to Home Screen* to install it. After the first visit it works offline.

## What it does

- **Powerlifting and Olympic lifting.** Warm-ups follow the lift (a squat warms up like a squat, a snatch like a snatch) and how heavy the work is compared with your saved max.
- **Plates you actually have.** kg and lb plates, mixed if needed, with exact conversions (a 55 lb plate is 24.95 kg). When a weight can't be made exactly, you get the closest one and the difference.
- **Fewest plate changes.** The whole ladder is planned together, with a line like "Add 5 kg per side" for each step.
- **Several exercises per session**, each as a weight, a % of your max, or a max out with opener, 2nd and 3rd attempts. Later exercises that are already warm get a shorter warm-up.
- **Gym mode:** one set at a time, Done / Missed, a rest timer that beeps when you're ready, choices after a missed attempt, and a summary that can save a new max.
- **History and backup:** finished workouts are kept on the phone, with Export / Import.
- **Several lifters on one phone.** A logo splash, then "Who's lifting?". Each lifter has their own profile, plates and history, with an optional 4-digit PIN. A new lifter is walked through setup once: name, discipline, pounds or kilos, plates, collars, maxes. After that, everything lives in the Profile, which has an Edit Plates & Equipment link for when the gym changes.

Everything is stored on your phone; there are no accounts.

## Development

Requires Node.js 22 or later.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # engine and storage tests
npm run build    # production build in dist/
```

In development, open `/?lifter=powerlifter` or `/?lifter=olympic` to load a test lifter (this replaces the setup and profile saved in that browser). See [src/testing/README.md](src/testing/README.md).

Pushing to `main` tests, builds and publishes the site with GitHub Actions ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)).

The design notes and roadmap are in [PLAN.md](PLAN.md).
