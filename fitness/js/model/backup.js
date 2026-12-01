// Backup & restore: JSON export/import with validation, and CSV export of sets.

import {
  SCHEMA_VERSION, normalizeSettings, normalizeSession, normalizeHabits, normalizeHabitLog,
  normalizeCardio, normalizeCustomExercise, normalizeStringMap, normalizeExerciseMeta,
} from './schema.js';
import { WORKOUTS } from '../data/program.js';
import { programInfo } from './program.js';

export const APP_ID = 'fitness-command-center';

export function buildExport(store) {
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: store.snapshotData(),
  };
}

// Parse and validate a backup file. Returns { ok, data, report } or { ok:false, error }.
export function parseBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'This file is not valid JSON.' }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'Unrecognised backup format.' };
  if (raw.app !== APP_ID || !raw.data || typeof raw.data !== 'object') {
    return { ok: false, error: 'This file is not a Fitness Command Center backup.' };
  }
  if (typeof raw.schemaVersion !== 'number' || raw.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: `Backup schema version ${raw.schemaVersion} is not supported by this version of the app.` };
  }
  const d = raw.data;
  const report = { sessions: 0, sessionsInvalid: 0, cardio: 0, cardioInvalid: 0, customExercises: 0, habitDays: 0 };
  const sessions = [];
  const seenDates = new Set();
  for (const s of Array.isArray(d.sessions) ? d.sessions : []) {
    const n = normalizeSession(s);
    if (!n || seenDates.has(n.date)) { report.sessionsInvalid++; continue; }
    seenDates.add(n.date);
    sessions.push(n);
  }
  report.sessions = sessions.length;
  const cardio = [];
  for (const c of Array.isArray(d.cardio) ? d.cardio : []) {
    const n = normalizeCardio(c);
    if (n) cardio.push(n); else report.cardioInvalid++;
  }
  report.cardio = cardio.length;
  const customExercises = (Array.isArray(d.customExercises) ? d.customExercises : []).map(normalizeCustomExercise).filter(Boolean);
  report.customExercises = customExercises.length;
  const habitLog = normalizeHabitLog(d.habitLog);
  report.habitDays = Object.keys(habitLog).length;
  return {
    ok: true,
    exportedAt: raw.exportedAt,
    report,
    data: {
      settings: normalizeSettings(d.settings),
      sessions,
      habits: normalizeHabits(d.habits),
      habitLog,
      cardio,
      customExercises,
      exerciseMeta: normalizeExerciseMeta(d.exerciseMeta),
      substitutions: normalizeStringMap(d.substitutions, 80),
    },
  };
}

// Merge imported data into the current dataset WITHOUT overwriting existing
// records: existing sessions/cardio/exercises win on conflict. Returns the
// merged dataset and a summary of what was added/skipped.
export function mergeData(current, incoming) {
  const summary = { sessionsAdded: 0, sessionsSkipped: 0, cardioAdded: 0, cardioSkipped: 0, exercisesAdded: 0, habitChecksAdded: 0 };
  const byDate = new Map(current.sessions.map((s) => [s.date, s]));
  for (const s of incoming.sessions) {
    if (byDate.has(s.date)) { summary.sessionsSkipped++; continue; }
    byDate.set(s.date, s); summary.sessionsAdded++;
  }
  const cardioIds = new Set(current.cardio.map((c) => c.id));
  const cardio = [...current.cardio];
  for (const c of incoming.cardio) {
    if (cardioIds.has(c.id)) { summary.cardioSkipped++; continue; }
    cardio.push(c); summary.cardioAdded++;
  }
  const exIds = new Set(current.customExercises.map((e) => e.id));
  const customExercises = [...current.customExercises];
  for (const e of incoming.customExercises) if (!exIds.has(e.id)) { customExercises.push(e); summary.exercisesAdded++; }
  const habitLog = JSON.parse(JSON.stringify(current.habitLog));
  for (const [date, day] of Object.entries(incoming.habitLog)) {
    habitLog[date] = habitLog[date] || {};
    for (const id of Object.keys(day)) if (!habitLog[date][id]) { habitLog[date][id] = true; summary.habitChecksAdded++; }
  }
  const habits = [...current.habits];
  const habitIds = new Set(habits.map((h) => h.id));
  for (const h of incoming.habits || []) if (!habitIds.has(h.id)) habits.push(h);
  const exerciseMeta = { ...incoming.exerciseMeta, ...current.exerciseMeta };
  const substitutions = { ...incoming.substitutions, ...current.substitutions };
  const settings = { ...current.settings, startDate: current.settings.startDate || incoming.settings.startDate };
  return {
    data: { settings, sessions: [...byDate.values()], habits, habitLog, cardio, customExercises, exerciseMeta, substitutions },
    summary,
  };
}

function csvCell(v) {
  if (v == null) return '';
  const s = String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildWorkoutCSV(store) {
  const settings = store.getSettings();
  const header = ['date', 'challenge_day', 'workout', 'session_status', 'exercise', 'exercise_id', 'substituted_for', 'skipped', 'set_number', 'weight', 'unit', 'reps', 'set_completed', 'set_note', 'exercise_note', 'session_note'];
  const rows = [header];
  for (const s of store.allSessions()) {
    const info = programInfo(settings.startDate, s.date);
    const day = info.day != null && info.day >= 1 ? info.day : '';
    const workout = WORKOUTS[s.workoutKey]?.name || s.workoutKey;
    if (!s.exercises.length) {
      rows.push([s.date, day, workout, s.status, '', '', '', '', '', '', '', '', '', '', '', s.notes]);
      continue;
    }
    for (const e of s.exercises) {
      const name = store.getExercise(e.exerciseId)?.name || e.name || e.exerciseId;
      const orig = e.originalExerciseId ? (store.getExercise(e.originalExerciseId)?.name || e.originalExerciseId) : '';
      if (!e.sets.length) {
        rows.push([s.date, day, workout, s.status, name, e.exerciseId, orig, e.skipped ? 'yes' : 'no', '', '', '', '', '', '', e.notes, s.notes]);
        continue;
      }
      e.sets.forEach((x, i) => {
        rows.push([s.date, day, workout, s.status, name, e.exerciseId, orig, e.skipped ? 'yes' : 'no', i + 1, x.weight ?? '', s.unit, x.reps ?? '', x.done ? 'yes' : 'no', x.note, e.notes, s.notes]);
      });
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
