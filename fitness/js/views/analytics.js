// Analytics: filters in one row above all content; every number below is
// computed from saved sessions that match the filters.

import { h, icon } from '../lib/dom.js';
import { WORKOUTS, STRENGTH_WORKOUTS, PHASES, PROGRAM_LENGTH } from '../data/program.js';
import { addDays, formatDate, isISODate } from '../lib/dates.js';
import { fmtCompact, fmtNum, plural } from '../lib/format.js';
import { filterSessions, summarize, weeklyTotals, exerciseHistory } from '../model/analytics.js';
import { dateForDay, programInfo } from '../model/program.js';
import { barChart, sparkline } from '../ui/charts.js';
import { pageHeader, statTile, emptyState, select } from '../ui/components.js';
import { exercisePanel } from '../ui/exercisePanel.js';

const filters = { range: 'all', from: '', to: '', workout: 'all', days: 'all', dayFrom: '', dayTo: '', exercise: 'all' };

export function render(ctx) {
  const { store, today } = ctx;
  const settings = store.getSettings();
  const unit = settings.units;
  filters.exercise = ctx.query.ex || 'all'; // the URL is the source of truth for the selected exercise
  const page = h('div', { class: 'page' });
  page.append(pageHeader('Analytics', 'Built only from sets you have marked complete'));

  const all = store.allSessions();
  const rerender = () => ctx.navigate(filters.exercise !== 'all' ? `#/analytics?ex=${encodeURIComponent(filters.exercise)}` : '#/analytics', { replace: true });

  // ---------- filter row
  const rangeOpts = [
    { value: 'all', label: 'All time' },
    ...(settings.startDate ? [{ value: 'program', label: 'This 75-day program' }] : []),
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
    { value: 'custom', label: 'Custom dates…' },
  ];
  const workoutOpts = [{ value: 'all', label: 'All workouts' }, ...STRENGTH_WORKOUTS.map((k) => ({ value: k, label: WORKOUTS[k].name }))];
  const dayOpts = [{ value: 'all', label: 'All program days' }, ...PHASES.map((p) => ({ value: p.key, label: `${p.name} (Days ${p.from}–${p.to})` })), { value: 'custom', label: 'Custom day range…' }];
  const logged = new Set();
  for (const s of all) for (const e of s.exercises) if (e.sets.some((x) => x.done)) logged.add(e.exerciseId);
  const exOpts = [{ value: 'all', label: 'All exercises' }, ...[...logged].map((id) => ({ value: id, label: store.getExercise(id)?.name || id })).sort((a, b) => a.label.localeCompare(b.label))];
  if (filters.exercise !== 'all' && !logged.has(filters.exercise) && store.getExercise(filters.exercise)) exOpts.push({ value: filters.exercise, label: store.getExercise(filters.exercise).name });

  const filterRow = h('div', { class: 'filter-row' },
    h('label', { class: 'filter' }, h('span', null, 'Dates'), select(rangeOpts, filters.range, (v) => { filters.range = v; rerender(); })),
    filters.range === 'custom' ? h('div', { class: 'filter filter-dates' },
      h('input', { class: 'input', type: 'date', value: filters.from, 'aria-label': 'From date', onchange: (e) => { filters.from = e.target.value; rerender(); } }),
      h('span', { class: 'muted' }, 'to'),
      h('input', { class: 'input', type: 'date', value: filters.to, 'aria-label': 'To date', onchange: (e) => { filters.to = e.target.value; rerender(); } })) : null,
    h('label', { class: 'filter' }, h('span', null, 'Workout'), select(workoutOpts, filters.workout, (v) => { filters.workout = v; rerender(); })),
    settings.startDate ? h('label', { class: 'filter' }, h('span', null, 'Program days'), select(dayOpts, filters.days, (v) => { filters.days = v; rerender(); })) : null,
    filters.days === 'custom' ? h('div', { class: 'filter filter-dates' },
      h('input', { class: 'input input-day', type: 'number', min: '1', max: String(PROGRAM_LENGTH), inputmode: 'numeric', placeholder: 'Day', value: filters.dayFrom, 'aria-label': 'From program day', onchange: (e) => { filters.dayFrom = e.target.value; rerender(); } }),
      h('span', { class: 'muted' }, 'to'),
      h('input', { class: 'input input-day', type: 'number', min: '1', max: String(PROGRAM_LENGTH), inputmode: 'numeric', placeholder: 'Day', value: filters.dayTo, 'aria-label': 'To program day', onchange: (e) => { filters.dayTo = e.target.value; rerender(); } })) : null,
    h('label', { class: 'filter' }, h('span', null, 'Exercise'), select(exOpts, filters.exercise, (v) => { filters.exercise = v; rerender(); })));
  page.append(filterRow);

  // ---------- apply filters
  const f = { workoutKey: filters.workout, startDate: settings.startDate };
  if (filters.range === 'program' && settings.startDate) { f.from = settings.startDate; f.to = dateForDay(settings.startDate, PROGRAM_LENGTH); }
  if (filters.range === '7') f.from = addDays(today, -6);
  if (filters.range === '30') f.from = addDays(today, -29);
  if (filters.range === 'custom') { if (isISODate(filters.from)) f.from = filters.from; if (isISODate(filters.to)) f.to = filters.to; }
  if (filters.days !== 'all') {
    const p = PHASES.find((x) => x.key === filters.days);
    if (p) { f.dayFrom = p.from; f.dayTo = p.to; } else { f.dayFrom = Number(filters.dayFrom) || undefined; f.dayTo = Number(filters.dayTo) || undefined; }
  }
  const sessions = filterSessions(all, f);
  const getEx = (id) => store.getExercise(id);

  if (!all.some((s) => s.exercises.some((e) => e.sets.some((x) => x.done)))) {
    page.append(h('section', { class: 'card' }, emptyState('chart', 'No completed sets yet', 'Log a workout and mark sets as done — your analytics will build from real records only.', h('a', { class: 'btn btn-primary', href: '#/workout' }, 'Go to today\'s workout'))));
    return page;
  }

  // ---------- single exercise
  if (filters.exercise !== 'all') {
    const ex = store.getExercise(filters.exercise);
    if (ex) {
      page.append(h('div', { class: 'section-title-row' },
        h('h2', { class: 'section-title' }, ex.name),
        h('a', { class: 'link', href: `#/library/${encodeURIComponent(ex.id)}` }, 'Exercise details')),
      exercisePanel(store, ex, sessions, { unit, startDate: settings.startDate }));
      return page;
    }
  }

  // ---------- overview of all exercises
  const sum = summarize(sessions, getEx, unit);
  page.append(h('div', { class: 'stat-grid' },
    statTile('Workouts with logged sets', String(sum.workouts), `${sum.completed} marked complete`),
    statTile('Completed sets', fmtCompact(sum.sets)),
    statTile('Total reps', fmtCompact(sum.reps)),
    statTile('Training volume', `${fmtCompact(sum.volume)} ${unit}`, 'Weighted exercises only')));

  if (!sessions.length || !sum.sets) {
    page.append(h('section', { class: 'card' }, emptyState('search', 'Nothing matches these filters', 'Try a wider date range or a different workout.')));
    return page;
  }

  if (settings.startDate) {
    const weeks = weeklyTotals(sessions, settings.startDate, getEx, unit, Math.ceil(PROGRAM_LENGTH / 7));
    const lastWeek = weeks.reduce((a, w, i) => (w.sets ? i : a), 0);
    const shown = weeks.slice(0, Math.max(lastWeek + 1, Math.min(weeks.length, 4)));
    const curWeek = programInfo(settings.startDate, today).week;
    const tableRows = shown.map((w) => h('tr', null, h('td', null, `Week ${w.week}`), h('td', null, String(w.workouts)), h('td', null, String(w.sets)), h('td', null, `${fmtCompact(w.volume)} ${unit}`)));
    page.append(h('div', { class: 'chart-grid' },
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Completed sets per program week')),
        barChart({ bars: shown.map((w) => ({ label: `W${w.week}`, value: w.sets, display: `${w.sets} sets`, sub: `Week ${w.week} · ${w.workouts} workouts`, current: w.week === curWeek })), ariaLabel: 'Completed sets per program week', integer: true }),
        h('p', { class: 'chart-caption' }, 'Program weeks start on your start date, not on Monday.')),
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, `Volume per program week (${unit})`)),
        barChart({ bars: shown.map((w) => ({ label: `W${w.week}`, value: Math.round(w.volume), display: `${fmtCompact(w.volume)} ${unit}`, sub: `Week ${w.week}`, current: w.week === curWeek })), ariaLabel: 'Training volume per program week' }),
        h('p', { class: 'chart-caption' }, 'A workload total across different exercises — useful for spotting busy or light weeks, not for comparing movements.'))),
    h('details', { class: 'card table-view' }, h('summary', null, 'Weekly data as a table'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'data-table' },
        h('thead', null, h('tr', null, h('th', null, 'Week'), h('th', null, 'Workouts'), h('th', null, 'Sets'), h('th', null, 'Volume'))),
        h('tbody', null, tableRows)))));
  }

  // per-exercise list
  page.append(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'By exercise'), h('span', { class: 'muted small' }, 'Tap for charts and records')),
    h('div', { class: 'ex-table' }, sum.exercises.map((r) => {
      const hist = exerciseHistory(sessions, r.exerciseId, unit, { weighted: r.weighted });
      const series = hist.map((x) => (r.weighted && x.topWeight != null ? x.topWeight : x.reps));
      return h('button', {
        type: 'button', class: 'ex-row',
        onclick: () => { filters.exercise = r.exerciseId; rerender(); },
      },
        h('span', { class: 'ex-row-main' }, h('strong', null, r.name),
          h('small', { class: 'muted' }, `${plural(r.sessions, 'session')} · ${plural(r.sets, 'set')} · last ${formatDate(r.lastDate)}`)),
        h('span', { class: 'ex-row-spark' }, sparkline(series)),
        h('span', { class: 'ex-row-val' }, r.weighted && r.topWeight != null ? h('strong', null, `${fmtNum(r.topWeight)} ${unit}`) : h('strong', null, `${r.reps} reps`),
          h('small', { class: 'muted' }, r.weighted && r.topWeight != null ? 'top weight' : 'total')),
        icon('right', 16));
    }))));
  return page;
}
