// Program-day calculations: which day of the 75-day challenge a date falls on,
// which workout is scheduled, and which guidance phase applies.

import { CYCLE, WORKOUTS, PROGRAM_LENGTH, phaseForDay } from '../data/program.js';
import { addDays, diffDays, isISODate } from '../lib/dates.js';

// The cycle is anchored to the start date — not to a weekday — so Day 1 is
// always Push regardless of which day of the week the program starts on.
export function workoutKeyForDay(day) {
  if (!Number.isInteger(day) || day < 1) return null;
  return CYCLE[(day - 1) % CYCLE.length];
}

export function programInfo(startDate, date) {
  if (!isISODate(startDate) || !isISODate(date)) {
    return { day: null, inProgram: false, before: false, after: false, workoutKey: null, workout: null, phase: null, week: null };
  }
  const day = diffDays(startDate, date) + 1;
  const inProgram = day >= 1 && day <= PROGRAM_LENGTH;
  const workoutKey = day >= 1 ? workoutKeyForDay(day) : null;
  return {
    day,
    inProgram,
    before: day < 1,
    after: day > PROGRAM_LENGTH,
    workoutKey,
    workout: workoutKey ? WORKOUTS[workoutKey] : null,
    phase: inProgram ? phaseForDay(day) : null,
    week: day >= 1 ? Math.ceil(day / 7) : null,
    cycleDay: day >= 1 ? ((day - 1) % CYCLE.length) + 1 : null,
  };
}

export function dateForDay(startDate, day) {
  return addDays(startDate, day - 1);
}

export function programDays(startDate) {
  const days = [];
  for (let d = 1; d <= PROGRAM_LENGTH; d++) {
    const date = dateForDay(startDate, d);
    days.push({ day: d, date, ...programInfo(startDate, date) });
  }
  return days;
}

export function totalWeeks() {
  return Math.ceil(PROGRAM_LENGTH / 7);
}
