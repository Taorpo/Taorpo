// Home dashboard: what to do today, program progress, habits, recent activity.

import { h, icon } from '../lib/dom.js';
import { WORKOUTS, PROGRAM_LENGTH, STRENGTH_WORKOUTS } from '../data/program.js';
import { formatDate, relativeLabel, todayISO, isISODate } from '../lib/dates.js';
import { fmtSet, fmtDuration, fmtNum, convertWeight, roundWeight, plural } from '../lib/format.js';
import { programInfo, dateForDay } from '../model/program.js';
import { sessionProgress, isLoggedSet } from '../model/sessions.js';
import { progressBar, toast, segmented, emptyState } from '../ui/components.js';

export function requestPersistentStorage() {
  try { navigator.storage?.persist?.(); } catch { /* optional */ }
}

export function startDateCard(ctx) {
  const { store } = ctx;
  const s = store.getSettings();
  let units = s.units;
  const dateIn = h('input', { class: 'input', type: 'date', value: todayISO(), 'aria-label': 'Program start date' });
  return h('section', { class: 'card setup-card' },
    h('div', { class: 'setup-head' }, h('span', { class: 'brand-mark lg', 'aria-hidden': 'true' }, '75'),
      h('div', null, h('h2', { class: 'card-title' }, 'Set up your 75-day program'),
        h('p', { class: 'muted small' }, 'Day 1 is a Push day, whatever weekday you start. You can change this later in Settings.'))),
    h('div', { class: 'setup-grid' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Start date'), dateIn),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Units'), segmented([{ value: 'lb', label: 'Pounds (lb)' }, { value: 'kg', label: 'Kilograms (kg)' }], units, (v) => { units = v; }, { ariaLabel: 'Units' })),
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: () => {
          if (!isISODate(dateIn.value)) { toast('Choose a valid start date', { kind: 'error' }); return; }
          if (store.updateSettings({ startDate: dateIn.value, units })) {
            requestPersistentStorage();
            toast('Program start date saved', { kind: 'success' });
            ctx.rerender();
          }
        },
      }, 'Start program')));
}

function statusOf(store, date) {
  const s = store.getSession(date);
  if (!s) return 'none';
  return s.status === 'completed' ? 'done' : 'progress';
}

export function render(ctx) {
  const { store, today } = ctx;
  const settings = store.getSettings();
  const page = h('div', { class: 'page' });
  if (!settings.startDate) {
    page.append(startDateCard(ctx), h('section', { class: 'card' },
      h('h2', { class: 'card-title' }, 'What\'s inside'),
      h('ul', { class: 'feature-list' },
        h('li', null, icon('dumbbell', 18), 'A 7-day Push / Pull / Legs / Recovery / Upper / Legs / Rest cycle, repeated for 75 days'),
        h('li', null, icon('history', 18), 'Set-by-set logging with your previous performance shown inline'),
        h('li', null, icon('chart', 18), 'Exercise history, personal records and progress charts from your real data'),
        h('li', null, icon('habits', 18), 'Flexible daily habits and optional cardio — no punishing streaks'),
        h('li', null, icon('download', 18), 'Everything stays on this device, with JSON / CSV backup'))));
    return page;
  }

  const info = programInfo(settings.startDate, today);
  const session = store.getSession(today);
  const todayKey = session?.workoutKey || info.workoutKey;
  const workout = todayKey ? WORKOUTS[todayKey] : null;

  // ---- today hero
  let heroBody;
  if (info.before) {
    heroBody = [
      h('div', { class: 'hero-kicker' }, 'Getting ready'),
      h('h1', { class: 'hero-title' }, `Day 1 starts ${relativeLabel(settings.startDate, today).toLowerCase() === 'tomorrow' ? 'tomorrow' : formatDate(settings.startDate, { weekday: true })}`),
      h('p', { class: 'hero-sub' }, 'Your first session is Push: chest, shoulders and triceps.'),
      h('div', { class: 'hero-actions' }, h('a', { class: 'btn btn-secondary', href: `#/workout/${settings.startDate}` }, 'Preview Day 1')),
    ];
  } else if (info.after) {
    heroBody = [
      h('div', { class: 'hero-kicker' }, 'Program complete'),
      h('h1', { class: 'hero-title' }, '75 days done'),
      h('p', { class: 'hero-sub' }, 'Your full history stays available. Review it in Analytics, or start a new block from Settings.'),
      h('div', { class: 'hero-actions' }, h('a', { class: 'btn btn-primary', href: '#/analytics' }, 'Review analytics'), h('a', { class: 'btn btn-secondary', href: '#/workout' }, 'Log a workout')),
    ];
  } else {
    const p = session ? sessionProgress(session) : null;
    const isStrength = workout.type === 'strength';
    const done = session?.status === 'completed';
    let cta;
    if (isStrength) cta = done ? 'Review workout' : session ? 'Continue workout' : 'Start workout';
    else if (workout.type === 'recovery') cta = done ? 'Review recovery' : 'Open recovery';
    else cta = 'Open day';
    const totalSets = workout.slots.reduce((a, s) => a + s.sets, 0);
    heroBody = [
      h('div', { class: 'hero-kicker' }, `Day ${info.day} · ${info.phase.name}`),
      h('h1', { class: 'hero-title' }, workout.type === 'rest' ? 'Rest day' : workout.name),
      h('p', { class: 'hero-sub' }, isStrength ? `${workout.focus} · ${workout.slots.length} exercises · ${totalSets} sets` : workout.focus),
      isStrength && p ? h('div', { class: 'hero-progress' }, progressBar(p.pct, 'Sets completed'), h('span', null, done ? 'Completed' : `${p.done} / ${p.total} sets`)) : null,
      h('div', { class: 'hero-actions' },
        h('a', { class: `btn ${done ? 'btn-secondary' : 'btn-primary'} btn-lg`, href: '#/workout' }, icon(isStrength ? 'play' : workout.type === 'recovery' ? 'leaf' : 'moon', 18), cta)),
    ];
  }
  page.append(h('section', { class: `hero ${session?.status === 'completed' ? 'hero-done' : ''}` }, ...heroBody));

  const grid = h('div', { class: 'dash-grid' });
  page.append(grid);

  // ---- program progress
  const elapsed = Math.max(0, Math.min(PROGRAM_LENGTH, info.day ?? 0));
  const sessions = store.allSessions();
  const endDate = dateForDay(settings.startDate, PROGRAM_LENGTH);
  const inWindow = sessions.filter((s) => s.date >= settings.startDate && s.date <= endDate);
  const strengthDone = inWindow.filter((s) => WORKOUTS[s.workoutKey]?.type === 'strength' && s.status === 'completed').length;
  let strengthScheduled = 0;
  for (let d = 1; d <= Math.min(elapsed, PROGRAM_LENGTH); d++) if (STRENGTH_WORKOUTS.includes(programInfo(settings.startDate, dateForDay(settings.startDate, d)).workoutKey)) strengthScheduled++;
  grid.append(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Program progress'), h('a', { class: 'link', href: '#/calendar' }, 'Calendar')),
    h('div', { class: 'progress-big' },
      h('span', { class: 'progress-num' }, info.before ? '0' : String(elapsed)), h('span', { class: 'muted' }, ` / ${PROGRAM_LENGTH} days`)),
    progressBar(elapsed / PROGRAM_LENGTH, 'Program progress'),
    h('div', { class: 'phase-row' }, ['Foundation', 'Progression', 'Refinement'].map((n, i) => h('span', { class: `phase-pill ${info.phase?.name === n ? 'active' : ''}` }, `${n} · ${i * 25 + 1}–${(i + 1) * 25}`))),
    h('div', { class: 'mini-stats' },
      h('div', null, h('strong', null, String(strengthDone)), h('span', null, 'workouts completed')),
      h('div', null, h('strong', null, String(strengthScheduled)), h('span', null, 'strength days so far')),
      h('div', null, h('strong', null, String(Math.max(0, PROGRAM_LENGTH - elapsed))), h('span', null, 'days remaining')))));

  // ---- this program week
  if (!info.before && !info.after) {
    const weekStartDay = (info.week - 1) * 7 + 1;
    const days = [];
    for (let d = weekStartDay; d < weekStartDay + 7 && d <= PROGRAM_LENGTH; d++) {
      const date = dateForDay(settings.startDate, d);
      const di = programInfo(settings.startDate, date);
      const st = statusOf(store, date);
      days.push(h('a', { class: `week-day ${date === today ? 'today' : ''} st-${st} type-${di.workout.type}`, href: `#/workout/${date}`, 'aria-label': `Day ${d}, ${di.workout.name}, ${st === 'done' ? 'completed' : st === 'progress' ? 'in progress' : 'not logged'}` },
        h('span', { class: 'wd-day' }, `D${d}`),
        h('span', { class: 'wd-dot' }, st === 'done' ? icon('check', 12) : null),
        h('span', { class: 'wd-name' }, di.workout.short)));
    }
    grid.append(h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, `Week ${info.week} of 11`)),
      h('div', { class: 'week-strip' }, days),
      upNext(store, settings, info)));
  }

  // ---- habits today
  grid.append(habitsQuick(ctx));

  // ---- recent performances
  grid.append(recentPerformances(store, settings));

  // ---- recent activity
  grid.append(recentActivity(store, settings));
  return page;
}

function upNext(store, settings, info) {
  const items = [];
  for (let d = info.day + 1; d <= Math.min(PROGRAM_LENGTH, info.day + 3); d++) {
    const date = dateForDay(settings.startDate, d);
    const w = programInfo(settings.startDate, date).workout;
    items.push(h('a', { class: 'list-row link-row', href: `#/workout/${date}` },
      h('span', { class: `type-dot type-${w.type}`, 'aria-hidden': 'true' }),
      h('span', { class: 'grow' }, h('strong', null, w.name), h('small', { class: 'muted block' }, `Day ${d} · ${relativeLabel(date)}`)),
      icon('right', 16)));
  }
  return items.length ? h('div', { class: 'stack-sm up-next' }, h('div', { class: 'eyebrow' }, 'Up next'), items) : null;
}

export function habitsQuick(ctx, date = ctx.today) {
  const { store } = ctx;
  const habits = store.getHabits().filter((x) => x.enabled);
  const day = store.getHabitDay(date);
  const count = h('span', { class: 'muted small' });
  const setCount = () => { const n = habits.filter((x) => store.getHabitDay(date)[x.id]).length; count.textContent = `${n} / ${habits.length}`; };
  setCount();
  const list = h('div', { class: 'habit-list' }, habits.map((x) => {
    const on = !!day[x.id];
    const btn = h('button', {
      type: 'button', class: `habit ${on ? 'on' : ''}`, 'aria-pressed': String(on),
      onclick: () => {
        const next = !store.getHabitDay(date)[x.id];
        if (store.setHabit(date, x.id, next)) { btn.classList.toggle('on', next); btn.setAttribute('aria-pressed', String(next)); setCount(); }
      },
    }, h('span', { class: 'check-box' }, icon('check', 14)), h('span', { class: 'habit-name' }, x.name));
    return btn;
  }));
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Today\'s habits'), h('span', { class: 'row-gap' }, count, h('a', { class: 'link', href: '#/habits' }, 'All'))),
    habits.length ? list : emptyState('habits', 'No habits enabled', 'Add or enable habits on the Habits page.'));
}

function recentPerformances(store, settings) {
  const unit = settings.units;
  const sessions = store.allSessions().filter((s) => s.exercises.some((e) => e.sets.some(isLoggedSet))).slice(-1);
  const last = sessions[0];
  const body = last
    ? h('div', { class: 'stack-sm' },
      h('div', { class: 'eyebrow' }, `${WORKOUTS[last.workoutKey]?.name || 'Workout'} · ${formatDate(last.date, { weekday: true })}`),
      last.exercises.filter((e) => !e.skipped && e.sets.some(isLoggedSet)).slice(0, 6).map((e) => {
        const ex = store.getExercise(e.exerciseId);
        const sets = e.sets.filter(isLoggedSet).map((s) => ({ ...s, weight: s.weight == null ? null : roundWeight(convertWeight(s.weight, last.unit, unit)) }));
        const top = sets.reduce((a, s) => ((s.weight ?? -1) > (a.weight ?? -1) || ((s.weight ?? -1) === (a.weight ?? -1) && s.reps > a.reps) ? s : a), sets[0]);
        return h('a', { class: 'list-row link-row', href: `#/library/${encodeURIComponent(e.exerciseId)}` },
          h('span', { class: 'grow' }, h('strong', null, ex?.name || e.name), h('small', { class: 'muted block' }, `${plural(sets.length, 'set')} · top ${fmtSet(top, unit, ex?.weighted !== false)}`)),
          icon('right', 16));
      }))
    : emptyState('chart', 'No sets logged yet', 'Your most recent exercise performances will show up here.');
  return h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Recent performance'), h('a', { class: 'link', href: '#/analytics' }, 'Analytics')), body);
}

function recentActivity(store, settings) {
  const items = [];
  for (const s of store.allSessions().slice(-8)) {
    const p = sessionProgress(s);
    const w = WORKOUTS[s.workoutKey];
    const info = programInfo(settings.startDate, s.date);
    items.push({
      date: s.date, sort: s.updatedAt,
      el: h('a', { class: 'list-row link-row', href: `#/workout/${s.date}` },
        h('span', { class: `type-dot type-${w?.type || 'strength'}`, 'aria-hidden': 'true' }),
        h('span', { class: 'grow' }, h('strong', null, w?.name || 'Workout'),
          h('small', { class: 'muted block' }, `${info.inProgram ? `Day ${info.day} · ` : ''}${formatDate(s.date, { weekday: true })}${w?.type === 'strength' ? ` · ${p.done}/${p.total} sets` : ''}`)),
        h('span', { class: `tag ${s.status === 'completed' ? 'tag-done' : 'tag-progress'}` }, s.status === 'completed' ? 'Done' : 'In progress')),
    });
  }
  for (const c of store.listCardio().slice(0, 5)) {
    items.push({
      date: c.date, sort: c.updatedAt,
      el: h('a', { class: 'list-row link-row', href: '#/habits' }, icon('walk', 18),
        h('span', { class: 'grow' }, h('strong', null, c.type), h('small', { class: 'muted block' }, `${formatDate(c.date, { weekday: true })} · ${fmtDuration(c.duration)}${c.distance ? ` · ${fmtNum(c.distance, { decimals: 2 })} ${c.distanceUnit}` : ''}`))),
    });
  }
  items.sort((a, b) => (a.date === b.date ? (a.sort < b.sort ? 1 : -1) : a.date < b.date ? 1 : -1));
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Recent activity')),
    items.length ? h('div', { class: 'stack-sm' }, items.slice(0, 6).map((i) => i.el)) : emptyState('history', 'Nothing logged yet', 'Workouts, recovery and cardio you log will appear here.'));
}

