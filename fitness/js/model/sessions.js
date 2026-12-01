// Workout session helpers: building a new (unsaved) session from the program
// template, set utilities, and previous-performance lookup.

import { WORKOUTS } from '../data/program.js';
import { uid } from '../lib/format.js';

export function emptySet(prefill = {}) {
  return { id: uid('s'), weight: prefill.weight ?? null, reps: prefill.reps ?? null, done: false, note: '' };
}

export function buildEntry(exercise, { slotId = null, sets, repMin, repMax, originalExerciseId = null } = {}) {
  const n = sets ?? exercise.defaultSets ?? 3;
  return {
    id: uid('e'),
    slotId,
    exerciseId: exercise.id,
    originalExerciseId,
    name: exercise.name,
    skipped: false,
    notes: '',
    targetSets: n,
    repMin: repMin ?? exercise.repMin ?? null,
    repMax: repMax ?? exercise.repMax ?? null,
    sets: Array.from({ length: n }, () => emptySet()),
  };
}

// Build a fresh session for a date from the workout template, applying any
// persistent slot substitutions the user has chosen.
export function buildDraftSession(store, date, workoutKey) {
  const workout = WORKOUTS[workoutKey];
  const now = new Date().toISOString();
  const exercises = [];
  for (const slot of workout?.slots || []) {
    const subId = store.getSubstitution(slot.id);
    const sub = subId ? store.getExercise(subId) : null;
    const base = store.getExercise(slot.exerciseId);
    const exercise = sub || base;
    if (!exercise) continue;
    exercises.push(buildEntry(exercise, {
      slotId: slot.id, sets: slot.sets, repMin: slot.repMin, repMax: slot.repMax,
      originalExerciseId: sub ? slot.exerciseId : null,
    }));
  }
  return {
    id: `w-${date}`,
    date,
    workoutKey,
    status: 'in_progress',
    unit: store.getSettings().units,
    notes: '',
    activities: {},
    exercises,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    _draft: true,
  };
}

export const isLoggedSet = (s) => s.done && s.reps != null && s.reps > 0;
export const hasValues = (s) => s.weight != null || s.reps != null;

export function sessionProgress(session) {
  let total = 0; let done = 0; let exercisesDone = 0; let exercisesActive = 0;
  for (const e of session.exercises || []) {
    if (e.skipped) continue;
    exercisesActive++;
    total += e.sets.length;
    const d = e.sets.filter((s) => s.done).length;
    done += d;
    if (e.sets.length && d === e.sets.length) exercisesDone++;
  }
  return { total, done, exercisesDone, exercisesActive, pct: total ? done / total : 0 };
}

export function sessionHasData(session) {
  if (!session) return false;
  if (session.notes) return true;
  if (Object.keys(session.activities || {}).length) return true;
  return (session.exercises || []).some((e) => e.skipped || e.notes || e.sets.some((s) => s.done || hasValues(s) || s.note));
}

// Sets with values that were never ticked off — offered for completion on finish.
export function uncheckedFilledSets(session) {
  const out = [];
  for (const e of session.exercises || []) {
    if (e.skipped) continue;
    for (const s of e.sets) if (!s.done && s.reps != null && s.reps > 0) out.push(s);
  }
  return out;
}

// Most recent earlier session containing this exercise with at least one logged set.
export function previousPerformance(sessions, exerciseId, beforeDate) {
  let best = null;
  for (const s of sessions) {
    if (s.date >= beforeDate) continue;
    for (const e of s.exercises || []) {
      if (e.exerciseId !== exerciseId || e.skipped) continue;
      const sets = e.sets.filter(isLoggedSet);
      if (!sets.length) continue;
      if (!best || s.date > best.date) best = { date: s.date, unit: s.unit, sets, notes: e.notes, workoutKey: s.workoutKey };
    }
  }
  return best;
}

export function workoutLabel(key) {
  return WORKOUTS[key]?.name || 'Workout';
}
