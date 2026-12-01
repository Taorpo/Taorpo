// Analytics computed strictly from stored sessions. A set counts only when it
// is marked done and has reps. Weights are converted to the display unit.
// Volume (weight × reps) is only computed for weighted exercises.

import { convertWeight } from '../lib/format.js';
import { isLoggedSet } from './sessions.js';
import { programInfo } from './program.js';

// Per-session performance of one exercise.
export function exerciseHistory(sessions, exerciseId, unit, { weighted = true } = {}) {
  const rows = [];
  for (const s of sessions) {
    for (const e of s.exercises || []) {
      if (e.exerciseId !== exerciseId || e.skipped) continue;
      const sets = e.sets.filter(isLoggedSet).map((x) => ({
        ...x,
        weight: x.weight == null ? null : convertWeight(x.weight, s.unit, unit),
      }));
      if (!sets.length) continue;
      let topWeight = null; let topWeightReps = null; let volume = 0; let reps = 0; let maxReps = 0; let volumeSets = 0;
      for (const x of sets) {
        reps += x.reps;
        maxReps = Math.max(maxReps, x.reps);
        if (weighted && x.weight != null && x.weight > 0) {
          volume += x.weight * x.reps;
          volumeSets++;
          if (topWeight == null || x.weight > topWeight || (x.weight === topWeight && x.reps > topWeightReps)) {
            topWeight = x.weight; topWeightReps = x.reps;
          }
        }
      }
      rows.push({
        date: s.date,
        workoutKey: s.workoutKey,
        status: s.status,
        sets,
        setCount: sets.length,
        reps,
        maxReps,
        topWeight,
        topWeightReps,
        volume: weighted && volumeSets ? volume : null,
        notes: e.notes,
        substitutedFor: e.originalExerciseId,
      });
    }
  }
  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
  return rows;
}

export function personalRecords(history, { weighted = true } = {}) {
  if (!history.length) return null;
  const pr = { heaviest: null, mostReps: null, bestVolume: null, mostSessionReps: null };
  for (const h of history) {
    for (const s of h.sets) {
      if (weighted && s.weight != null && s.weight > 0) {
        if (!pr.heaviest || s.weight > pr.heaviest.weight || (s.weight === pr.heaviest.weight && s.reps > pr.heaviest.reps)) {
          pr.heaviest = { weight: s.weight, reps: s.reps, date: h.date };
        }
      }
      if (!pr.mostReps || s.reps > pr.mostReps.reps || (s.reps === pr.mostReps.reps && (s.weight ?? 0) > (pr.mostReps.weight ?? 0))) {
        pr.mostReps = { reps: s.reps, weight: s.weight, date: h.date };
      }
    }
    if (h.volume != null && (!pr.bestVolume || h.volume > pr.bestVolume.volume)) pr.bestVolume = { volume: h.volume, date: h.date };
    if (!pr.mostSessionReps || h.reps > pr.mostSessionReps.reps) pr.mostSessionReps = { reps: h.reps, date: h.date };
  }
  return pr;
}

// Neutral description of change between first and latest logged session.
export function trendSummary(history, { weighted = true } = {}) {
  if (history.length < 2) return null;
  const first = history[0]; const last = history[history.length - 1];
  if (weighted && first.topWeight != null && last.topWeight != null) {
    return { metric: 'topWeight', from: first.topWeight, to: last.topWeight, delta: last.topWeight - first.topWeight, sessions: history.length, fromDate: first.date, toDate: last.date };
  }
  return { metric: 'reps', from: first.reps, to: last.reps, delta: last.reps - first.reps, sessions: history.length, fromDate: first.date, toDate: last.date };
}

// Filter sessions by date range, workout type and program-day range.
export function filterSessions(sessions, { from, to, workoutKey, dayFrom, dayTo, startDate } = {}) {
  return sessions.filter((s) => {
    if (from && s.date < from) return false;
    if (to && s.date > to) return false;
    if (workoutKey && workoutKey !== 'all' && s.workoutKey !== workoutKey) return false;
    if ((dayFrom || dayTo) && startDate) {
      const { day } = programInfo(startDate, s.date);
      if (day == null) return false;
      if (dayFrom && day < dayFrom) return false;
      if (dayTo && day > dayTo) return false;
    }
    return true;
  });
}

export function summarize(sessions, getExercise, unit) {
  let sets = 0; let reps = 0; let volume = 0; let workouts = 0; let completed = 0;
  const perExercise = new Map();
  for (const s of sessions) {
    let any = false;
    for (const e of s.exercises || []) {
      if (e.skipped) continue;
      const ex = getExercise(e.exerciseId);
      const weighted = ex ? ex.weighted !== false : true;
      for (const x of e.sets) {
        if (!isLoggedSet(x)) continue;
        any = true;
        sets++;
        reps += x.reps;
        let v = 0;
        if (weighted && x.weight != null && x.weight > 0) {
          v = convertWeight(x.weight, s.unit, unit) * x.reps;
          volume += v;
        }
        const rec = perExercise.get(e.exerciseId) || { exerciseId: e.exerciseId, name: ex?.name || e.name || e.exerciseId, weighted, sessions: new Set(), sets: 0, reps: 0, volume: 0, topWeight: null, lastDate: null };
        rec.sessions.add(s.date);
        rec.sets++;
        rec.reps += x.reps;
        rec.volume += v;
        if (weighted && x.weight != null) {
          const w = convertWeight(x.weight, s.unit, unit);
          if (rec.topWeight == null || w > rec.topWeight) rec.topWeight = w;
        }
        if (!rec.lastDate || s.date > rec.lastDate) rec.lastDate = s.date;
        perExercise.set(e.exerciseId, rec);
      }
    }
    if (any) workouts++;
    if (s.status === 'completed' && (s.exercises || []).length) completed++;
  }
  const exercises = [...perExercise.values()].map((r) => ({ ...r, sessions: r.sessions.size, volume: r.weighted ? r.volume : null }));
  exercises.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
  return { sets, reps, volume, workouts, completed, exercises };
}

// Per program-week totals (weeks are anchored to the start date, not to Mondays).
export function weeklyTotals(sessions, startDate, getExercise, unit, weeks) {
  const out = Array.from({ length: weeks }, (_, i) => ({ week: i + 1, sets: 0, volume: 0, workouts: 0 }));
  for (const s of sessions) {
    const { day } = programInfo(startDate, s.date);
    if (day == null || day < 1) continue;
    const w = Math.ceil(day / 7);
    if (w > weeks) continue;
    let any = false;
    for (const e of s.exercises || []) {
      if (e.skipped) continue;
      const ex = getExercise(e.exerciseId);
      const weighted = ex ? ex.weighted !== false : true;
      for (const x of e.sets) {
        if (!isLoggedSet(x)) continue;
        any = true;
        out[w - 1].sets++;
        if (weighted && x.weight != null && x.weight > 0) out[w - 1].volume += convertWeight(x.weight, s.unit, unit) * x.reps;
      }
    }
    if (any) out[w - 1].workouts++;
  }
  return out;
}
