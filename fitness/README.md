# 75-Day Fitness Command Center

A personal training app for a 75-day program: today's workout, set-by-set logging with your previous session shown inline, per-exercise history and records, analytics charts, a 75-day calendar, flexible daily habits and optional cardio.

It's a static web app with no build step and no runtime dependencies. All data stays in your browser on your device.

## Run it

```bash
cd fitness
python3 -m http.server 8765 --bind 127.0.0.1   # or: npm start
# open http://127.0.0.1:8765
```

Any static host works (GitHub Pages, Netlify, a NAS). It must be served over `http(s)`, because ES modules don't load from `file://`. Once loaded it works offline (service worker), and it can be installed to a phone home screen ("Add to Home Screen").

## Training program

| Day | Workout | Exercises |
|---|---|---|
| 1 | Push | DB chest press 3×8–12 · Incline DB press 3×8–12 · Seated shoulder press 2×8–12 · Lateral raise 3×12–15 · Triceps cable pushdown 3×10–12 · Overhead triceps extension 2×10–12 |
| 2 | Pull | Lat pulldown 3×8–12 · Seated cable row 3×8–12 · Chest-supported row 2×10–12 · Reverse fly 2×12–15 · Seated biceps curl 3×10–12 · Hammer curl 2×10–12 |
| 3 | Legs A | Squat or goblet squat 3×8–10 · Leg press 3×10–12 · Romanian deadlift 3×8–10 · Leg curl 2×10–12 · Calf raise 3×12–15 |
| 4 | Active recovery | Optional walk, mobility, stretching |
| 5 | Upper body | Incline DB press 3×8–12 · Lat pulldown 3×8–12 · Seated cable row 3×10–12 · DB shoulder press 2×8–12 · Lateral raise 2×12–15 · Triceps pushdown 2×10–12 · DB curl 2×10–12 |
| 6 | Legs B | Hip thrust 3×8–12 · Bulgarian split squat 2×8–10 / side · Leg extension 2×10–12 · Seated leg curl 3×10–12 · Calf raise 3×12–15 |
| 7 | Rest | — |

The cycle is anchored to your **start date**, not to a weekday: Day 1 is always Push. Phases (guidance only; nothing forces weight increases) are Foundation (1–25), Progression (26–50) and Refinement (51–75).

The same movement appearing on two days shares one exercise identity, and therefore one history. For example, Lat pulldown on Pull and Upper days, and "Triceps cable pushdown" / "Triceps pushdown". "Squat or goblet squat" defaults to Barbell squat; tap **Swap** to use Goblet squat. They are tracked separately because they aren't directly comparable.

## Features

- **Workout logger.** Prescribed sets are generated for you. Each set has weight and reps fields with ± steppers, plus a ✓ button. Tapping ✓ on an empty row accepts the greyed-in values from your last session (or the previous set), so a repeat performance is a single tap. Ticking a set pre-fills the next set's weight and starts the optional rest timer. You can add, remove or reorder sets, add per-set and per-exercise notes, skip an exercise, swap one (optionally remembered for future workouts), add extra exercises, or change the day's workout. Everything autosaves; **Save** and **Finish workout** give explicit confirmation. Completed workouts stay editable, and you can delete a record (with Undo).
- **Previous performance** for each exercise appears above its sets ("Last · Nov 24 — 1: 25 lb × 10 …"). It is neutral: there are no automatic "add weight" prompts.
- **Exercise history and records.** Each exercise shows every logged session set by set, along with heaviest set, most reps, best session volume, a trend summary and progress charts. History is keyed by a permanent exercise id, so swapping, editing or reprogramming never detaches it.
- **Analytics.** Filter by date range, workout type, program days or phase, and exercise. Shows totals, sets and volume per program week, a per-exercise list with sparklines, and drill-down charts (top weight / volume / reps). Everything is computed only from sets marked complete. Volume (weight × reps) is skipped for bodyweight exercises.
- **Calendar.** A 75-day grid laid out in program weeks, showing completed, in-progress, recovery, rest and cardio days. Tap a day for its details, then open or edit its log. Missed days are shown neutrally ("Not logged"), never as failures.
- **Form guides.** Every built-in exercise has start and finish illustrations: a dressed, anatomically shaped figure (face, hair, shorts, shoes) drawn with the actual equipment, movement arrows, the target muscles highlighted, and a faint outline of the other position to show the range of motion. Key positions carry joint-angle callouts (e.g. knee angle in a lunge) and straight-line guides (e.g. push-up, hip thrust, flat back). They are original vector drawings, not photos, generated from joint positions in `js/data/illustrations.js` and `js/lib/rig.js` and rendered by `js/ui/illustration.js`, so they scale cleanly and follow light/dark mode. Open them from the **Form** button on any exercise in the logger, or from the Library page.
- **Exercise library.** 48 built-in exercises with instructions and substitutes. Search, filter by muscle or equipment, add personal notes and a demo link (video/image URL), and create, edit or hide custom exercises (hiding keeps their history).
- **Habits and cardio.** Editable habit list with daily check-offs, date navigation and a 7-day summary, with no streaks. The cardio log records type, duration, distance and notes; there are no calorie fields.
- **Settings.** Start date, restart program (history is kept), lb/kg units, dark/light/system theme and rest timer options. Backup and restore: JSON export, CSV export of every set, and JSON import (merge or replace) with validation. There is an automatic restore point before risky operations, and a confirmation step for deleting all data.

## Architecture

```
fitness/
  index.html, manifest.webmanifest, sw.js, icons/, css/app.css
  js/
    main.js            router (hash-based), app shell, theme
    store.js           persistence layer (localStorage)
    data/program.js    exercise catalog, 7-day cycle, phases, default habits
    model/             pure logic, unit-tested in Node
      schema.js        validation/normalisation for every record type
      program.js       start date → program day / workout / phase
      sessions.js      session drafts, progress, previous performance
      analytics.js     history, PRs, trends, filters, weekly totals
      backup.js        JSON export/import/merge, CSV export
    ui/                components, SVG charts, rest timer, pickers
    views/             overview, workout, calendar, analytics, library, habits, settings
  tests/
    model.test.mjs     unit tests (node --test)
    e2e.cjs            Playwright end-to-end test
```

**Storage.** Data lives in `localStorage` under namespaced, versioned keys (`fcc.v1.*`). Each workout is its own key (`fcc.v1.w.YYYY-MM-DD`), so saving one day can never overwrite another, and there is at most one record per date. Every read is validated by `schema.js`. Unreadable data is set aside under a `corrupt.*` key rather than overwritten. Every write is checked, and failures (for example, storage full) are shown immediately. Weights are stored in the unit they were logged in and converted for display. Changes made in another tab are picked up automatically.

## Single-file build (for hosts that serve one page)

```bash
node tools/build-single-file.mjs out.html   # inline CSS + one inline script, no dependencies
```

In a hosted viewer that blocks direct downloads, exports use the viewer's `downloads` capability when available and otherwise show the text to copy. The hosted build follows the viewer's light/dark setting by default.

## Tests

```bash
npm test                 # 16 unit tests: cycle maths, persistence, analytics, backup/import, CSV, illustration geometry
npm start & npm run test:e2e   # 81 browser checks (needs Playwright installed)
```

The end-to-end test drives a full gym session on an emulated iPhone. It covers setup, logging, steppers, one-tap sets, add/remove sets, swap and skip, notes, finishing, reload and browser-restart persistence, previous performance, remembered substitutions, recovery and rest days, calendar, analytics (totals checked against hand-computed values), chart interaction, library search and custom exercises, habits, cardio, JSON/CSV export, malformed import, delete-all, restore by import, merge without duplicates, delete with undo, no horizontal overflow at 390px and 360px, light theme, and zero console errors.

## Limitations

- Data is stored per browser, per device. Nothing syncs between your phone and laptop. Use Export/Import to move data, and export a backup regularly. Clearing site data or using a private window erases it. The app requests persistent storage, but browsers can still evict it (Safari may remove it after about 7 days without visiting the site, unless the app is added to the home screen).
- One workout record per calendar date.
- The program template itself (exercises, set counts) is fixed in `js/data/program.js`. Per-day changes are done in the logger (add/remove sets, swap, add exercise), and persistent per-slot swaps are supported.
- Illustrations are stylised diagrams of one representative set-up per exercise (e.g. standing vs seated, barbell vs dumbbell variants are noted in each caption). They show positions, not a full video. Custom exercises have no illustration; add a reference link instead.
- After an update, the service worker serves the cached version on the first load and the new version on the next.
