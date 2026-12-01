// 75-day calendar laid out in program weeks (anchored to the start date).
// Unlogged past days are shown neutrally — nothing is treated as a failure.

import { h, icon } from '../lib/dom.js';
import { WORKOUTS, PROGRAM_LENGTH } from '../data/program.js';
import { formatDate, formatShort, isISODate, weekday } from '../lib/dates.js';
import { fmtDuration, fmtNum, plural } from '../lib/format.js';
import { programDays, programInfo } from '../model/program.js';
import { sessionProgress } from '../model/sessions.js';
import { pageHeader, progressBar } from '../ui/components.js';
import { startDateCard } from './overview.js';

let selected = null;

export function render(ctx) {
  const { store, today } = ctx;
  const settings = store.getSettings();
  const page = h('div', { class: 'page' });
  if (!settings.startDate) {
    page.append(pageHeader('Calendar', 'Your 75-day program at a glance'), startDateCard(ctx));
    return page;
  }
  const days = programDays(settings.startDate);
  const qDate = ctx.params[0] && isISODate(ctx.params[0]) ? ctx.params[0] : null;
  if (qDate) selected = qDate;
  if (!selected || !days.some((d) => d.date === selected)) {
    const t = days.find((d) => d.date === today);
    selected = t ? t.date : days[0].date;
  }

  const sessions = store.allSessions();
  const sessionMap = new Map(sessions.map((s) => [s.date, s]));
  const cardioDates = new Set(store.listCardio().map((c) => c.date));
  const completed = days.filter((d) => sessionMap.get(d.date)?.status === 'completed').length;
  const todayInfo = programInfo(settings.startDate, today);

  page.append(pageHeader('Calendar', `${formatDate(days[0].date, { year: true })} – ${formatDate(days[days.length - 1].date, { year: true })}`));

  const summary = h('section', { class: 'card cal-summary' },
    h('div', { class: 'mini-stats' },
      h('div', null, h('strong', null, todayInfo.inProgram ? `Day ${todayInfo.day}` : todayInfo.before ? 'Not started' : 'Complete'), h('span', null, todayInfo.phase ? `${todayInfo.phase.name} phase` : 'Program')),
      h('div', null, h('strong', null, String(completed)), h('span', null, 'days completed')),
      h('div', null, h('strong', null, String(days.filter((d) => sessionMap.get(d.date)?.status === 'in_progress').length)), h('span', null, 'in progress'))),
    progressBar(Math.max(0, Math.min(PROGRAM_LENGTH, todayInfo.day ?? 0)) / PROGRAM_LENGTH, 'Program progress'),
    h('div', { class: 'legend' },
      h('span', null, h('i', { class: 'swatch swatch-done' }), 'Completed'),
      h('span', null, h('i', { class: 'swatch swatch-progress' }), 'In progress'),
      h('span', null, h('i', { class: 'swatch swatch-today' }), 'Today'),
      h('span', null, h('i', { class: 'swatch swatch-recovery' }), 'Recovery'),
      h('span', null, h('i', { class: 'swatch swatch-rest' }), 'Rest')));
  page.append(summary);

  const layout = h('div', { class: 'cal-layout' });
  const grid = h('div', { class: 'cal-grid', role: 'grid', 'aria-label': '75-day program calendar' });
  const detail = h('div', { class: 'cal-detail' });
  layout.append(h('section', { class: 'card cal-card' }, grid), detail);
  page.append(layout);

  const cells = [];
  for (let w = 0; w < Math.ceil(PROGRAM_LENGTH / 7); w++) {
    const row = h('div', { class: 'cal-week', role: 'row' }, h('div', { class: 'cal-week-label', role: 'rowheader' }, `W${w + 1}`));
    for (let i = 0; i < 7; i++) {
      const d = days[w * 7 + i];
      if (!d) { row.append(h('div', { class: 'cal-cell empty', 'aria-hidden': 'true' })); continue; }
      const s = sessionMap.get(d.date);
      const st = s ? (s.status === 'completed' ? 'done' : 'progress') : 'none';
      const future = d.date > today;
      const cell = h('button', {
        type: 'button', role: 'gridcell',
        class: `cal-cell type-${d.workout.type} st-${st} ${d.date === today ? 'today' : ''} ${future ? 'future' : ''} ${d.date === selected ? 'selected' : ''}`,
        'aria-label': `Day ${d.day}, ${formatDate(d.date, { weekday: true })}, ${(s ? WORKOUTS[s.workoutKey] : d.workout).name}${st === 'done' ? ', completed' : st === 'progress' ? ', in progress' : ''}`,
        'aria-selected': String(d.date === selected),
        onclick: () => select(d.date),
      },
        h('span', { class: 'cal-day' }, String(d.day)),
        h('span', { class: 'cal-date' }, `${weekday(d.date)} ${formatShort(d.date)}`),
        h('span', { class: 'cal-name' }, h('span', { class: 'cal-name-full' }, (s ? WORKOUTS[s.workoutKey] : d.workout)?.short || ''), h('span', { class: 'cal-name-abbr', 'aria-hidden': 'true' }, (s ? WORKOUTS[s.workoutKey] : d.workout)?.abbr || '')),
        h('span', { class: 'cal-marks' },
          st === 'done' ? h('span', { class: 'cal-check' }, icon('check', 12)) : st === 'progress' ? h('span', { class: 'cal-dot' }) : null,
          cardioDates.has(d.date) ? h('span', { class: 'cal-cardio', title: 'Cardio logged' }, icon('walk', 12)) : null));
      cells.push({ date: d.date, el: cell });
      row.append(cell);
    }
    grid.append(row);
  }

  function select(date) {
    selected = date;
    for (const c of cells) { c.el.classList.toggle('selected', c.date === date); c.el.setAttribute('aria-selected', String(c.date === date)); }
    renderDetail();
    if (window.innerWidth < 960) detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderDetail() {
    const date = selected;
    const d = programInfo(settings.startDate, date);
    const s = sessionMap.get(date);
    const w = s ? WORKOUTS[s.workoutKey] : d.workout;
    const habits = store.getHabits().filter((x) => x.enabled);
    const hd = store.getHabitDay(date);
    const cardio = store.listCardio().filter((c) => c.date === date);
    const p = s ? sessionProgress(s) : null;
    const isPast = date < today;
    let statusLine;
    if (s?.status === 'completed') statusLine = h('span', { class: 'tag tag-done' }, 'Completed');
    else if (s) statusLine = h('span', { class: 'tag tag-progress' }, 'In progress');
    else if (w.type === 'rest') statusLine = h('span', { class: 'tag tag-muted' }, 'Rest');
    else statusLine = h('span', { class: 'tag tag-muted' }, isPast ? 'Not logged' : date === today ? 'Today' : 'Upcoming');

    detail.replaceChildren(h('section', { class: 'card' },
      h('div', { class: 'card-head' },
        h('div', null, h('div', { class: 'eyebrow' }, `Day ${d.day} · ${d.phase?.name || ''}`), h('h2', { class: 'card-title' }, formatDate(date, { weekday: true, year: true }))),
        statusLine),
      h('div', { class: 'detail-workout' },
        h('span', { class: `type-dot type-${w.type}`, 'aria-hidden': 'true' }),
        h('div', null, h('strong', null, w.name), h('small', { class: 'muted block' }, w.focus),
          s && s.workoutKey !== d.workoutKey ? h('small', { class: 'muted block' }, `Scheduled: ${d.workout.name}`) : null)),
      s && w.type === 'strength' ? h('div', { class: 'stack-sm' },
        progressBar(p.pct, 'Sets completed'),
        h('div', { class: 'muted small' }, `${p.done} / ${p.total} sets · ${plural(p.exercisesDone, 'exercise')} complete`),
        h('ul', { class: 'detail-ex' }, s.exercises.map((e) => {
          const done = e.sets.filter((x) => x.done).length;
          return h('li', { class: e.skipped ? 'muted' : '' }, h('span', null, store.getExercise(e.exerciseId)?.name || e.name), h('span', { class: 'muted' }, e.skipped ? 'Skipped' : `${done}/${e.sets.length}`));
        }))) : null,
      s && w.type === 'recovery' ? h('div', { class: 'muted small' }, Object.keys(s.activities).length ? `Recovery: ${Object.keys(s.activities).map((k) => WORKOUTS.recovery.activities.find((a) => a.id === k)?.label || k).join(', ')}` : 'No recovery activities ticked') : null,
      s?.notes ? h('p', { class: 'note-quote' }, s.notes) : null,
      cardio.length ? h('div', { class: 'stack-sm' }, cardio.map((c) => h('div', { class: 'list-row' }, icon('walk', 16), h('span', null, `${c.type} · ${fmtDuration(c.duration)}${c.distance ? ` · ${fmtNum(c.distance, { decimals: 2 })} ${c.distanceUnit}` : ''}`)))) : null,
      habits.length ? h('div', { class: 'muted small' }, `Habits: ${habits.filter((x) => hd[x.id]).length} / ${habits.length}`) : null,
      h('div', { class: 'row-gap wrap' },
        h('a', { class: 'btn btn-primary', href: `#/workout/${date}` }, s ? (s.status === 'completed' ? 'View / edit log' : 'Continue log') : w.type === 'rest' ? 'Open day' : 'Open workout'),
        h('a', { class: 'btn btn-secondary', href: `#/habits?date=${date}` }, 'Habits & cardio'))));
  }
  renderDetail();

  const other = sessions.filter((s) => s.date < days[0].date || s.date > days[days.length - 1].date);
  if (other.length) {
    page.append(h('section', { class: 'card' },
      h('h2', { class: 'card-title' }, 'Logged outside this program window'),
      h('p', { class: 'muted small' }, 'Records from before your start date or after Day 75. They still count in exercise history.'),
      h('div', { class: 'stack-sm' }, other.slice().reverse().map((s) => h('a', { class: 'list-row link-row', href: `#/workout/${s.date}` },
        h('span', { class: 'grow' }, h('strong', null, WORKOUTS[s.workoutKey]?.name || 'Workout'), h('small', { class: 'muted block' }, formatDate(s.date, { weekday: true, year: true }))),
        icon('right', 16))))));
  }
  return page;
}
