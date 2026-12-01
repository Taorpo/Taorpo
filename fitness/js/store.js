// Persistent store. Each collection lives under its own localStorage key and
// every workout session under its own key ("fcc.v1.w.YYYY-MM-DD"), so saving one
// record can never overwrite another. All writes are synchronous and checked.

import { BUILTIN_EXERCISES, DEFAULT_HABITS } from './data/program.js';
import {
  SCHEMA_VERSION, normalizeSettings, normalizeSession, normalizeHabits, normalizeHabitLog,
  normalizeCardio, normalizeCustomExercise, normalizeStringMap, normalizeExerciseMeta,
} from './model/schema.js';

export const NS = 'fcc.v1.';
const K = {
  meta: `${NS}meta`,
  settings: `${NS}settings`,
  habits: `${NS}habits`,
  habitLog: `${NS}habitLog`,
  cardio: `${NS}cardio`,
  custom: `${NS}customExercises`,
  exMeta: `${NS}exerciseMeta`,
  subs: `${NS}substitutions`,
  snapshot: `${NS}snapshot`,
};
const SESSION_PREFIX = `${NS}w.`;

const BUILTIN_MAP = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]));

function memoryBackend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

export function createStore(backend, { onError = () => {} } = {}) {
  const ls = backend || memoryBackend();
  let state;
  const listeners = new Set();

  function readJSON(key, fallback) {
    let raw;
    try { raw = ls.getItem(key); } catch (e) { onError(e); return fallback; }
    if (raw == null) return fallback;
    try { return JSON.parse(raw); } catch (e) {
      // Preserve unreadable data instead of silently overwriting it later.
      try { ls.setItem(`${NS}corrupt.${key.slice(NS.length)}.${Date.now()}`, raw); } catch { /* ignore */ }
      onError(new Error(`Stored data for "${key}" was unreadable and has been set aside.`));
      return fallback;
    }
  }

  function write(key, value) {
    try {
      ls.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      onError(e?.name === 'QuotaExceededError'
        ? new Error('Storage is full — export a backup and free space.')
        : new Error(`Could not save: ${e?.message || e}`));
      return false;
    }
  }

  function remove(key) {
    try { ls.removeItem(key); return true; } catch (e) { onError(e); return false; }
  }

  function allKeys() {
    const keys = [];
    try { for (let i = 0; i < ls.length; i++) keys.push(ls.key(i)); } catch (e) { onError(e); }
    return keys.filter(Boolean);
  }

  function load() {
    const meta = readJSON(K.meta, null);
    const sessions = {};
    for (const key of allKeys()) {
      if (!key.startsWith(SESSION_PREFIX)) continue;
      const s = normalizeSession(readJSON(key, null));
      if (s) sessions[s.date] = s;
    }
    const custom = (readJSON(K.custom, []) || []);
    state = {
      meta: meta && typeof meta === 'object' ? meta : null,
      settings: normalizeSettings(readJSON(K.settings, {})),
      sessions,
      habits: normalizeHabits(readJSON(K.habits, null)) || DEFAULT_HABITS.map((h) => ({ ...h, enabled: true })),
      habitLog: normalizeHabitLog(readJSON(K.habitLog, {})),
      cardio: (Array.isArray(readJSON(K.cardio, [])) ? readJSON(K.cardio, []) : []).map(normalizeCardio).filter(Boolean),
      customExercises: (Array.isArray(custom) ? custom : []).map(normalizeCustomExercise).filter(Boolean),
      exerciseMeta: normalizeExerciseMeta(readJSON(K.exMeta, {})),
      substitutions: normalizeStringMap(readJSON(K.subs, {}), 80),
    };
    if (!state.meta) {
      state.meta = { schemaVersion: SCHEMA_VERSION, createdAt: new Date().toISOString() };
      write(K.meta, state.meta);
    }
  }

  function emit(what) { for (const fn of listeners) fn(what); }

  load();

  const api = {
    reload() { load(); emit('reload'); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get meta() { return state.meta; },

    // ---- settings
    getSettings() { return state.settings; },
    updateSettings(patch) {
      const next = normalizeSettings({ ...state.settings, ...patch, restTimer: { ...state.settings.restTimer, ...(patch.restTimer || {}) } });
      const ok = write(K.settings, next);
      if (ok) { state.settings = next; emit('settings'); }
      return ok;
    },

    // ---- sessions
    getSession(date) { return state.sessions[date] || null; },
    allSessions() { return Object.values(state.sessions).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); },
    saveSession(session) {
      const s = normalizeSession({ ...session, updatedAt: new Date().toISOString() });
      if (!s) { onError(new Error('Workout could not be saved: invalid data.')); return false; }
      const ok = write(SESSION_PREFIX + s.date, s);
      if (ok) {
        state.sessions[s.date] = s;
        Object.assign(session, { id: s.id, updatedAt: s.updatedAt, createdAt: s.createdAt });
        emit('sessions');
      }
      return ok;
    },
    deleteSession(date) {
      const ok = remove(SESSION_PREFIX + date);
      if (ok) { delete state.sessions[date]; emit('sessions'); }
      return ok;
    },

    // ---- habits
    getHabits() { return state.habits; },
    saveHabits(list) {
      const next = normalizeHabits(list) || [];
      const ok = write(K.habits, next);
      if (ok) { state.habits = next; emit('habits'); }
      return ok;
    },
    getHabitDay(date) { return state.habitLog[date] || {}; },
    getHabitLog() { return state.habitLog; },
    setHabit(date, habitId, value) {
      const log = { ...state.habitLog };
      const day = { ...(log[date] || {}) };
      if (value) day[habitId] = true; else delete day[habitId];
      if (Object.keys(day).length) log[date] = day; else delete log[date];
      const ok = write(K.habitLog, log);
      if (ok) { state.habitLog = log; emit('habits'); }
      return ok;
    },

    // ---- cardio
    listCardio() { return [...state.cardio].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)); },
    saveCardio(entry) {
      const c = normalizeCardio({ ...entry, updatedAt: new Date().toISOString() });
      if (!c) { onError(new Error('Enter a duration or distance.')); return null; }
      const list = state.cardio.filter((x) => x.id !== c.id);
      list.push(c);
      const ok = write(K.cardio, list);
      if (ok) { state.cardio = list; emit('cardio'); return c; }
      return null;
    },
    deleteCardio(id) {
      const list = state.cardio.filter((x) => x.id !== id);
      const ok = write(K.cardio, list);
      if (ok) { state.cardio = list; emit('cardio'); }
      return ok;
    },

    // ---- exercises
    getExercise(id) {
      return BUILTIN_MAP.get(id) || state.customExercises.find((e) => e.id === id) || null;
    },
    allExercises({ includeArchived = false } = {}) {
      const custom = state.customExercises.filter((e) => includeArchived || !e.archived);
      return [...BUILTIN_EXERCISES, ...custom];
    },
    customExercises() { return state.customExercises; },
    saveCustomExercise(exercise) {
      const e = normalizeCustomExercise(exercise);
      if (!e) { onError(new Error('Exercise needs a name.')); return null; }
      const list = state.customExercises.filter((x) => x.id !== e.id);
      list.push(e);
      const ok = write(K.custom, list);
      if (ok) { state.customExercises = list; emit('exercises'); return e; }
      return null;
    },
    deleteCustomExercise(id) {
      const list = state.customExercises.filter((x) => x.id !== id);
      const ok = write(K.custom, list);
      if (ok) { state.customExercises = list; emit('exercises'); }
      return ok;
    },
    getExerciseMeta(id) { return state.exerciseMeta[id] || {}; },
    setExerciseMeta(id, patch) {
      const all = { ...state.exerciseMeta };
      const rec = { ...(all[id] || {}), ...patch };
      for (const k of Object.keys(rec)) if (!rec[k]) delete rec[k];
      if (Object.keys(rec).length) all[id] = rec; else delete all[id];
      const next = normalizeExerciseMeta(all);
      const ok = write(K.exMeta, next);
      if (ok) { state.exerciseMeta = next; emit('exercises'); }
      return ok;
    },

    // ---- substitutions (persistent per program slot)
    getSubstitution(slotId) { return state.substitutions[slotId] || null; },
    getSubstitutions() { return state.substitutions; },
    setSubstitution(slotId, exerciseId) {
      const next = { ...state.substitutions };
      if (exerciseId) next[slotId] = exerciseId; else delete next[slotId];
      const ok = write(K.subs, next);
      if (ok) { state.substitutions = next; emit('exercises'); }
      return ok;
    },

    // ---- whole-dataset operations (backup / restore / reset)
    snapshotData() {
      return {
        settings: state.settings,
        sessions: api.allSessions(),
        habits: state.habits,
        habitLog: state.habitLog,
        cardio: state.cardio,
        customExercises: state.customExercises,
        exerciseMeta: state.exerciseMeta,
        substitutions: state.substitutions,
      };
    },
    counts() {
      return {
        sessions: Object.keys(state.sessions).length,
        cardio: state.cardio.length,
        habitDays: Object.keys(state.habitLog).length,
        customExercises: state.customExercises.length,
      };
    },
    // Writes a full dataset. Every record is written individually; stale session keys are removed.
    writeAll(data) {
      const results = [];
      results.push(write(K.settings, normalizeSettings(data.settings)));
      results.push(write(K.habits, normalizeHabits(data.habits) || DEFAULT_HABITS.map((h) => ({ ...h, enabled: true }))));
      results.push(write(K.habitLog, normalizeHabitLog(data.habitLog)));
      results.push(write(K.cardio, (data.cardio || []).map(normalizeCardio).filter(Boolean)));
      results.push(write(K.custom, (data.customExercises || []).map(normalizeCustomExercise).filter(Boolean)));
      results.push(write(K.exMeta, normalizeExerciseMeta(data.exerciseMeta)));
      results.push(write(K.subs, normalizeStringMap(data.substitutions, 80)));
      const keep = new Set();
      for (const raw of data.sessions || []) {
        const s = normalizeSession(raw);
        if (!s) continue;
        keep.add(SESSION_PREFIX + s.date);
        results.push(write(SESSION_PREFIX + s.date, s));
      }
      for (const key of allKeys()) if (key.startsWith(SESSION_PREFIX) && !keep.has(key)) remove(key);
      load();
      emit('reload');
      return results.every(Boolean);
    },
    saveSnapshot(reason) {
      return write(K.snapshot, { reason, savedAt: new Date().toISOString(), data: api.snapshotData() });
    },
    getSnapshotInfo() {
      const snap = readJSON(K.snapshot, null);
      if (!snap || !snap.data) return null;
      return { reason: snap.reason, savedAt: snap.savedAt, sessions: (snap.data.sessions || []).length };
    },
    restoreSnapshot() {
      const snap = readJSON(K.snapshot, null);
      if (!snap || !snap.data) return false;
      const current = api.snapshotData();
      const ok = api.writeAll(snap.data);
      // Keep the pre-restore state as the new snapshot so restore is itself undoable.
      write(K.snapshot, { reason: 'Before restoring snapshot', savedAt: new Date().toISOString(), data: current });
      return ok;
    },
    clearAll() {
      for (const key of allKeys()) if (key.startsWith(NS) && key !== K.snapshot) remove(key);
      load();
      emit('reload');
    },
  };
  return api;
}
