import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createStore } from '../js/store.js';
import { programInfo, workoutKeyForDay, programDays } from '../js/model/program.js';
import { buildDraftSession, previousPerformance, sessionProgress } from '../js/model/sessions.js';
import { exerciseHistory, personalRecords, summarize, filterSessions, weeklyTotals } from '../js/model/analytics.js';
import { buildExport, parseBackup, mergeData, buildWorkoutCSV } from '../js/model/backup.js';
import { addDays, diffDays, isISODate } from '../js/lib/dates.js';

function backend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _m: m,
  };
}

function logSession(store, date, workoutKey, fill) {
  const s = buildDraftSession(store, date, workoutKey);
  delete s._draft;
  fill(s);
  assert.ok(store.saveSession(s));
  return s;
}

test('dates: arithmetic across DST and month boundaries', () => {
  assert.equal(addDays('2026-03-07', 2), '2026-03-09');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(diffDays('2026-02-27', '2026-03-01'), 2);
  assert.equal(isISODate('2026-02-30'), false);
  assert.equal(isISODate('2026-02-28'), true);
});

test('program: 7-day cycle repeats from the start date regardless of weekday', () => {
  // 2026-12-03 is a Thursday.
  const start = '2026-12-03';
  assert.equal(programInfo(start, start).workoutKey, 'push');
  assert.equal(programInfo(start, addDays(start, 3)).workoutKey, 'recovery');
  assert.equal(programInfo(start, addDays(start, 6)).workoutKey, 'rest');
  assert.equal(programInfo(start, addDays(start, 7)).workoutKey, 'push');
  assert.equal(programInfo(start, addDays(start, 74)).day, 75);
  assert.equal(programInfo(start, addDays(start, 74)).workoutKey, workoutKeyForDay(75));
  assert.equal(workoutKeyForDay(75), 'upper'); // (75-1) % 7 = 4
});

test('program: day 75 workout and phases', () => {
  const start = '2026-01-01';
  const days = programDays(start);
  assert.equal(days.length, 75);
  assert.equal(days[0].phase.key, 'foundation');
  assert.equal(days[24].phase.key, 'foundation');
  assert.equal(days[25].phase.key, 'progression');
  assert.equal(days[50].phase.key, 'refinement');
  assert.equal(days[74].phase.key, 'refinement');
  const info = programInfo(start, '2025-12-31');
  assert.equal(info.before, true);
  assert.equal(programInfo(start, addDays(start, 75)).after, true);
});

test('store: sessions persist independently and survive reload', () => {
  const b = backend();
  const store = createStore(b);
  store.updateSettings({ startDate: '2026-11-01', units: 'lb' });
  logSession(store, '2026-11-01', 'push', (s) => { s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 25, reps: 10, done: true }; });
  logSession(store, '2026-11-02', 'pull', (s) => { s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 70, reps: 12, done: true }; });
  // Edit day 1 — day 2 must be untouched.
  const s1 = store.getSession('2026-11-01');
  s1.exercises[0].sets[1] = { ...s1.exercises[0].sets[1], weight: 25, reps: 9, done: true };
  store.saveSession(s1);
  const reloaded = createStore(b);
  assert.equal(reloaded.allSessions().length, 2);
  assert.equal(reloaded.getSession('2026-11-01').exercises[0].sets[1].reps, 9);
  assert.equal(reloaded.getSession('2026-11-02').exercises[0].sets[0].weight, 70);
  assert.equal(reloaded.getSettings().startDate, '2026-11-01');
});

test('store: one record per date (no duplicates)', () => {
  const store = createStore(backend());
  logSession(store, '2026-11-01', 'push', () => {});
  logSession(store, '2026-11-01', 'push', () => {});
  assert.equal(store.allSessions().length, 1);
});

test('store: corrupt data is set aside, not lost', () => {
  const b = backend();
  b.setItem('fcc.v1.settings', '{not json');
  const store = createStore(b, { onError: () => {} });
  assert.equal(store.getSettings().startDate, null);
  assert.ok([...b._m.keys()].some((k) => k.startsWith('fcc.v1.corrupt.settings')));
});

test('substitution keeps history attached to the performed exercise', () => {
  const store = createStore(backend());
  store.setSubstitution('legsA-1', 'goblet-squat');
  const s = buildDraftSession(store, '2026-11-03', 'legsA');
  assert.equal(s.exercises[0].exerciseId, 'goblet-squat');
  assert.equal(s.exercises[0].originalExerciseId, 'back-squat');
});

test('previous performance + analytics use real logged sets only', () => {
  const store = createStore(backend());
  store.updateSettings({ startDate: '2026-11-01' });
  logSession(store, '2026-11-01', 'push', (s) => {
    const e = s.exercises[0];
    e.sets[0] = { ...e.sets[0], weight: 25, reps: 10, done: true };
    e.sets[1] = { ...e.sets[1], weight: 25, reps: 10, done: true };
    e.sets[2] = { ...e.sets[2], weight: 25, reps: 9, done: false }; // not completed: excluded
  });
  logSession(store, '2026-11-08', 'push', (s) => {
    const e = s.exercises[0];
    e.sets[0] = { ...e.sets[0], weight: 30, reps: 8, done: true };
  });
  const all = store.allSessions();
  const prev = previousPerformance(all, 'db-chest-press', '2026-11-08');
  assert.equal(prev.date, '2026-11-01');
  assert.equal(prev.sets.length, 2);
  const hist = exerciseHistory(all, 'db-chest-press', 'lb');
  assert.equal(hist.length, 2);
  assert.equal(hist[0].volume, 500);
  assert.equal(hist[1].topWeight, 30);
  const pr = personalRecords(hist);
  assert.equal(pr.heaviest.weight, 30);
  assert.equal(pr.bestVolume.volume, 500);
  const sum = summarize(all, (id) => store.getExercise(id), 'lb');
  assert.equal(sum.sets, 3);
  assert.equal(sum.reps, 28);
  assert.equal(sum.volume, 740);
  const wk = weeklyTotals(all, '2026-11-01', (id) => store.getExercise(id), 'lb', 11);
  assert.equal(wk[0].sets, 2);
  assert.equal(wk[1].sets, 1);
  assert.equal(filterSessions(all, { dayFrom: 8, dayTo: 14, startDate: '2026-11-01' }).length, 1);
});

test('kg/lb conversion in analytics', () => {
  const store = createStore(backend());
  store.updateSettings({ units: 'kg' });
  logSession(store, '2026-11-01', 'push', (s) => { s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 10, reps: 10, done: true }; });
  const hist = exerciseHistory(store.allSessions(), 'db-chest-press', 'lb');
  assert.ok(Math.abs(hist[0].topWeight - 22.0462) < 0.001);
});

test('bodyweight exercises never get a volume', () => {
  const store = createStore(backend());
  const s = buildDraftSession(store, '2026-11-01', 'push');
  s.exercises[0].exerciseId = 'push-up';
  s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], reps: 20, done: true };
  delete s._draft;
  store.saveSession(s);
  const hist = exerciseHistory(store.allSessions(), 'push-up', 'lb', { weighted: false });
  assert.equal(hist[0].volume, null);
  assert.equal(summarize(store.allSessions(), (id) => store.getExercise(id), 'lb').volume, 0);
});

test('backup: export -> import round-trip, merge never overwrites', () => {
  const a = createStore(backend());
  a.updateSettings({ startDate: '2026-11-01' });
  logSession(a, '2026-11-01', 'push', (s) => { s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 25, reps: 10, done: true }; });
  a.saveCardio({ date: '2026-11-04', type: 'Walk', duration: 30 });
  a.setHabit('2026-11-01', 'reading', true);
  const json = JSON.stringify(buildExport(a));

  const parsed = parseBackup(json);
  assert.ok(parsed.ok);
  assert.equal(parsed.report.sessions, 1);

  const b = createStore(backend());
  logSession(b, '2026-11-01', 'push', (s) => { s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 99, reps: 1, done: true }; });
  const { data, summary } = mergeData(b.snapshotData(), parsed.data);
  assert.equal(summary.sessionsSkipped, 1);
  assert.equal(summary.cardioAdded, 1);
  b.writeAll(data);
  assert.equal(b.getSession('2026-11-01').exercises[0].sets[0].weight, 99);
  assert.equal(b.listCardio().length, 1);
  assert.equal(b.getHabitDay('2026-11-01').reading, true);
});

test('backup: malformed input is rejected cleanly', () => {
  assert.equal(parseBackup('nope').ok, false);
  assert.equal(parseBackup('{"foo":1}').ok, false);
  assert.equal(parseBackup(JSON.stringify({ app: 'fitness-command-center', schemaVersion: 99, data: {} })).ok, false);
  const r = parseBackup(JSON.stringify({ app: 'fitness-command-center', schemaVersion: 1, data: { sessions: [{ date: 'bad' }, { date: '2026-11-01', workoutKey: 'push', exercises: [{ exerciseId: 'db-chest-press', sets: [{ weight: 'abc', reps: 5, done: true }] }] }] } }));
  assert.ok(r.ok);
  assert.equal(r.report.sessions, 1);
  assert.equal(r.report.sessionsInvalid, 1);
  assert.equal(r.data.sessions[0].exercises[0].sets[0].weight, null);
});

test('replace import + snapshot restore', () => {
  const store = createStore(backend());
  logSession(store, '2026-11-01', 'push', () => {});
  store.saveSnapshot('test');
  store.writeAll({ sessions: [], cardio: [] });
  assert.equal(store.allSessions().length, 0);
  assert.ok(store.restoreSnapshot());
  assert.equal(store.allSessions().length, 1);
});

test('CSV export escapes and neutralises formulas', () => {
  const store = createStore(backend());
  logSession(store, '2026-11-01', 'push', (s) => { s.notes = '=HYPERLINK("x"), "quoted"'; s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], weight: 25, reps: 10, done: true }; });
  const csv = buildWorkoutCSV(store);
  const lines = csv.split('\r\n');
  assert.equal(lines[0].split(',')[0], 'date');
  assert.ok(lines[1].includes(`"'=HYPERLINK(""x""), ""quoted"""`));
  assert.equal(sessionProgress(store.getSession('2026-11-01')).done, 1);
});

// ---- exercise illustrations
import { BUILTIN_EXERCISES } from '../js/data/program.js';
import { SCENES } from '../js/data/illustrations.js';
import { solveSide, solveFront, LEN, dist } from '../js/lib/rig.js';

test('illustrations: every built-in exercise has a scene with two valid frames', () => {
  for (const ex of BUILTIN_EXERCISES) {
    const sc = SCENES[ex.id];
    assert.ok(sc, `missing illustration for ${ex.id}`);
    assert.equal(sc.frames.length, 2, ex.id);
    assert.ok(Array.isArray(sc.muscles) && sc.muscles.length, `${ex.id} needs target muscles`);
    sc.frames.forEach((f, i) => {
      const j = sc.view === 'front' ? solveFront(f.pose) : solveSide(f.pose);
      for (const [k, p] of Object.entries(j)) assert.ok(p.every(Number.isFinite), `${ex.id} frame ${i} joint ${k} is not finite`);
      const props = sc.draw(j, i);
      for (const d of [...(props.back || []), ...(props.front || [])].flat(Infinity)) {
        const pts = d.pts || [[d.x, d.y]];
        assert.ok(pts.every((q) => q.every(Number.isFinite)), `${ex.id} frame ${i} has a non-finite prop`);
      }
      if (sc.view !== 'front') {
        assert.ok(dist(j.H, j.A) <= LEN.th + LEN.sh + 0.5, `${ex.id} frame ${i}: ankle out of reach`);
        assert.ok(j.A[1] <= 0 && j.T[1] <= 6, `${ex.id} frame ${i}: foot below the floor`);
      }
    });
  }
  const unknown = Object.keys(SCENES).filter((id) => !BUILTIN_EXERCISES.some((e) => e.id === id));
  assert.deepEqual(unknown, []);
});

test('pull day uses the seated biceps curl; upper day keeps the dumbbell curl; old history stays on db-curl', async () => {
  const { WORKOUTS } = await import('../js/data/program.js');
  assert.equal(WORKOUTS.pull.slots[4].exerciseId, 'seated-db-curl');
  assert.deepEqual([WORKOUTS.pull.slots[4].sets, WORKOUTS.pull.slots[4].repMin, WORKOUTS.pull.slots[4].repMax], [3, 10, 12]);
  assert.equal(WORKOUTS.upper.slots.find((s) => s.id === 'upper-7').exerciseId, 'db-curl');
  const store = createStore(backend());
  const draft = buildDraftSession(store, '2026-11-03', 'pull');
  assert.equal(draft.exercises[4].exerciseId, 'seated-db-curl');
  assert.equal(draft.exercises[4].sets.length, 3);
  // a Pull session logged before the change keeps its db-curl record and history
  const old = buildDraftSession(store, '2026-11-02', 'pull');
  delete old._draft;
  old.exercises[4].exerciseId = 'db-curl';
  old.exercises[4].sets[0] = { ...old.exercises[4].sets[0], weight: 20, reps: 10, done: true };
  assert.ok(store.saveSession(old));
  assert.equal(exerciseHistory(store.allSessions(), 'db-curl', 'lb').length, 1);
  assert.equal(exerciseHistory(store.allSessions(), 'seated-db-curl', 'lb').length, 0);
});
