// Validation / normalisation for every persisted record type. Used when loading
// from storage and when importing backups, so malformed data never reaches the UI.

import { isISODate } from '../lib/dates.js';
import { uid } from '../lib/format.js';

export const SCHEMA_VERSION = 1;

const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v, { min = -Infinity, max = Infinity, int = false } = {}) => {
  if (v === '' || v == null) return null;
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return int ? Math.round(n) : n;
};
const bool = (v) => v === true;
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const ts = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);

export const DEFAULT_SETTINGS = {
  startDate: null,
  units: 'lb',
  theme: 'dark',
  restTimer: { enabled: true, autoStart: true, seconds: 90 },
};

export function normalizeSettings(raw) {
  const s = isObj(raw) ? raw : {};
  const rt = isObj(s.restTimer) ? s.restTimer : {};
  return {
    startDate: isISODate(s.startDate) ? s.startDate : null,
    units: s.units === 'kg' ? 'kg' : 'lb',
    theme: ['dark', 'light', 'system'].includes(s.theme) ? s.theme : 'dark',
    restTimer: {
      enabled: rt.enabled !== false,
      autoStart: rt.autoStart !== false,
      seconds: num(rt.seconds, { min: 10, max: 900, int: true }) ?? 90,
    },
  };
}

export function normalizeSet(raw) {
  if (!isObj(raw)) return null;
  return {
    id: str(raw.id, 64) || uid('s'),
    weight: num(raw.weight, { min: 0, max: 5000 }),
    reps: num(raw.reps, { min: 0, max: 1000, int: true }),
    done: bool(raw.done),
    note: str(raw.note, 500),
  };
}

export function normalizeEntry(raw) {
  if (!isObj(raw) || typeof raw.exerciseId !== 'string' || !raw.exerciseId) return null;
  const sets = Array.isArray(raw.sets) ? raw.sets.map(normalizeSet).filter(Boolean).slice(0, 30) : [];
  return {
    id: str(raw.id, 64) || uid('e'),
    slotId: typeof raw.slotId === 'string' ? raw.slotId : null,
    exerciseId: str(raw.exerciseId, 80),
    originalExerciseId: typeof raw.originalExerciseId === 'string' ? raw.originalExerciseId : null,
    name: str(raw.name, 120),
    skipped: bool(raw.skipped),
    notes: str(raw.notes, 2000),
    targetSets: num(raw.targetSets, { min: 0, max: 30, int: true }),
    repMin: num(raw.repMin, { min: 0, max: 1000, int: true }),
    repMax: num(raw.repMax, { min: 0, max: 1000, int: true }),
    sets,
  };
}

export function normalizeSession(raw) {
  if (!isObj(raw) || !isISODate(raw.date)) return null;
  if (typeof raw.workoutKey !== 'string' || !raw.workoutKey) return null;
  const exercises = Array.isArray(raw.exercises) ? raw.exercises.map(normalizeEntry).filter(Boolean).slice(0, 40) : [];
  const activities = {};
  if (isObj(raw.activities)) for (const [k, v] of Object.entries(raw.activities)) if (v === true) activities[str(k, 40)] = true;
  const now = new Date().toISOString();
  return {
    id: `w-${raw.date}`,
    date: raw.date,
    workoutKey: str(raw.workoutKey, 40),
    status: raw.status === 'completed' ? 'completed' : 'in_progress',
    unit: raw.unit === 'kg' ? 'kg' : 'lb',
    notes: str(raw.notes, 5000),
    activities,
    exercises,
    createdAt: ts(raw.createdAt) || now,
    updatedAt: ts(raw.updatedAt) || now,
    completedAt: ts(raw.completedAt),
  };
}

export function normalizeHabits(raw) {
  if (!Array.isArray(raw)) return null;
  const seen = new Set();
  const out = [];
  for (const h of raw) {
    if (!isObj(h) || typeof h.id !== 'string' || !h.id || seen.has(h.id)) continue;
    const name = str(h.name, 80).trim();
    if (!name) continue;
    seen.add(h.id);
    out.push({ id: h.id.slice(0, 64), name, hint: str(h.hint, 160), enabled: h.enabled !== false });
  }
  return out;
}

export function normalizeHabitLog(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const [date, day] of Object.entries(raw)) {
    if (!isISODate(date) || !isObj(day)) continue;
    const rec = {};
    for (const [id, v] of Object.entries(day)) if (v === true) rec[id.slice(0, 64)] = true;
    if (Object.keys(rec).length) out[date] = rec;
  }
  return out;
}

export function normalizeCardio(raw) {
  if (!isObj(raw) || !isISODate(raw.date)) return null;
  const duration = num(raw.duration, { min: 0, max: 1440 });
  const distance = num(raw.distance, { min: 0, max: 1000 });
  if (duration == null && distance == null) return null;
  const now = new Date().toISOString();
  return {
    id: str(raw.id, 64) || uid('c'),
    date: raw.date,
    type: str(raw.type, 60) || 'Other',
    duration,
    distance,
    distanceUnit: raw.distanceUnit === 'km' ? 'km' : 'mi',
    notes: str(raw.notes, 2000),
    createdAt: ts(raw.createdAt) || now,
    updatedAt: ts(raw.updatedAt) || now,
  };
}

export function normalizeCustomExercise(raw) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id.startsWith('custom-')) return null;
  const name = str(raw.name, 120).trim();
  if (!name) return null;
  const repMin = num(raw.repMin, { min: 1, max: 100, int: true });
  const repMax = num(raw.repMax, { min: 1, max: 100, int: true });
  return {
    id: raw.id.slice(0, 80),
    name,
    muscle: str(raw.muscle, 40) || 'Other',
    equipment: str(raw.equipment, 40) || 'Other',
    weighted: raw.weighted !== false,
    perSide: bool(raw.perSide),
    defaultSets: num(raw.defaultSets, { min: 1, max: 10, int: true }) ?? 3,
    repMin: repMin ?? 8,
    repMax: Math.max(repMax ?? 12, repMin ?? 8),
    instructions: Array.isArray(raw.instructions) ? raw.instructions.map((s) => str(s, 400)).filter(Boolean).slice(0, 12) : [],
    referenceUrl: /^https?:\/\//i.test(raw.referenceUrl || '') ? str(raw.referenceUrl, 500) : '',
    substitutes: Array.isArray(raw.substitutes) ? raw.substitutes.filter((s) => typeof s === 'string').slice(0, 12) : [],
    archived: bool(raw.archived),
    builtin: false,
    custom: true,
  };
}

export function normalizeStringMap(raw, max = 5000) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && v) out[k.slice(0, 80)] = v.slice(0, max);
  return out;
}

export function normalizeExerciseMeta(raw) {
  // Per-exercise user metadata for built-in and custom exercises: notes, reference link.
  const out = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!isObj(v)) continue;
    const rec = {};
    if (typeof v.notes === 'string' && v.notes) rec.notes = v.notes.slice(0, 5000);
    if (typeof v.referenceUrl === 'string' && /^https?:\/\//i.test(v.referenceUrl)) rec.referenceUrl = v.referenceUrl.slice(0, 500);
    if (Object.keys(rec).length) out[k.slice(0, 80)] = rec;
  }
  return out;
}
