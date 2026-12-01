// Daily habits (flexible, no punitive streaks) and optional cardio log.

import { h, icon } from '../lib/dom.js';
import { addDays, formatDate, isISODate, relativeLabel, weekday, formatShort } from '../lib/dates.js';
import { fmtDuration, fmtNum, uid } from '../lib/format.js';
import { programInfo } from '../model/program.js';
import { pageHeader, emptyState, openModal, toast, confirmDialog } from '../ui/components.js';
import { openCardioForm } from '../ui/cardioForm.js';
import { habitsQuick } from './overview.js';

export function render(ctx) {
  const { store, today } = ctx;
  const date = isISODate(ctx.query.date) ? ctx.query.date : today;
  const settings = store.getSettings();
  const info = programInfo(settings.startDate, date);
  const page = h('div', { class: 'page' });
  page.append(pageHeader('Habits & cardio', 'Supportive daily check-ins — skip anything that doesn\'t fit the day',
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => manageHabits(ctx) }, icon('edit', 16), 'Edit habits')));

  const go = (d) => ctx.navigate(d === today ? '#/habits' : `#/habits?date=${d}`);
  page.append(h('div', { class: 'date-nav card' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous day', onclick: () => go(addDays(date, -1)) }, icon('left')),
    h('div', { class: 'date-nav-mid' },
      h('div', { class: 'date-nav-title' }, relativeLabel(date, today)),
      h('div', { class: 'date-nav-sub' }, `${formatDate(date, { weekday: true, year: true })}${info.inProgram ? ` · Day ${info.day}` : ''}`)),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next day', disabled: date >= today, onclick: () => go(addDays(date, 1)) }, icon('right'))));

  const grid = h('div', { class: 'dash-grid' });
  page.append(grid);
  const quick = habitsQuick(ctx, date);
  quick.querySelector('.card-title').textContent = date === today ? 'Today\'s habits' : `Habits · ${formatDate(date)}`;
  quick.querySelector('.link')?.remove();
  grid.append(quick);
  grid.append(weekly(store, date, today));

  // ---- cardio
  const cardio = store.listCardio();
  const totalMin = cardio.reduce((a, c) => a + (c.duration || 0), 0);
  const last7 = cardio.filter((c) => c.date > addDays(today, -7) && c.date <= today);
  page.append(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Cardio'),
      h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: () => openCardioForm(store, { date, onSaved: () => ctx.rerender() }) }, icon('plus', 16), 'Log cardio')),
    h('p', { class: 'muted small' }, 'Optional and recovery-friendly. Duration and distance only — no calorie tracking.'),
    cardio.length ? h('div', { class: 'mini-stats' },
      h('div', null, h('strong', null, String(last7.length)), h('span', null, 'sessions in last 7 days')),
      h('div', null, h('strong', null, fmtDuration(last7.reduce((a, c) => a + (c.duration || 0), 0))), h('span', null, 'last 7 days')),
      h('div', null, h('strong', null, fmtDuration(totalMin)), h('span', null, 'all time'))) : null,
    cardio.length
      ? h('div', { class: 'stack-sm' }, cardio.map((c) => h('div', { class: 'list-row' },
        icon('walk', 18),
        h('span', { class: 'grow' }, h('strong', null, c.type),
          h('small', { class: 'muted block' }, `${formatDate(c.date, { weekday: true })} · ${fmtDuration(c.duration)}${c.distance ? ` · ${fmtNum(c.distance, { decimals: 2 })} ${c.distanceUnit}` : ''}${c.notes ? ` · ${c.notes}` : ''}`)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Edit ${c.type} on ${formatDate(c.date)}`, onclick: () => openCardioForm(store, { entry: c, onSaved: () => ctx.rerender() }) }, icon('edit', 18)),
        h('button', {
          type: 'button', class: 'icon-btn', 'aria-label': `Delete ${c.type} on ${formatDate(c.date)}`,
          onclick: async () => {
            if (!(await confirmDialog({ title: 'Delete cardio entry?', message: `${c.type} on ${formatDate(c.date, { weekday: true })}`, confirmLabel: 'Delete', danger: true }))) return;
            if (store.deleteCardio(c.id)) { toast('Cardio entry deleted', { action: { label: 'Undo', onClick: () => { store.saveCardio(c); ctx.rerender(); } } }); ctx.rerender(); }
          },
        }, icon('trash', 18)))))
      : emptyState('walk', 'No cardio logged', 'Walks, rides, swims — log them here if you like.')));
  return page;
}

function weekly(store, date, today) {
  const habits = store.getHabits().filter((x) => x.enabled);
  const days = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
  const log = store.getHabitLog();
  const table = h('div', { class: 'habit-week', role: 'table', 'aria-label': 'Habits over the last 7 days' },
    h('div', { class: 'hw-row hw-head', role: 'row' }, h('span', { role: 'columnheader' }, ''),
      days.map((d) => h('span', { role: 'columnheader', class: d === today ? 'today' : '' }, h('b', null, weekday(d).slice(0, 2)), h('small', null, formatShort(d)))),
      h('span', { role: 'columnheader' }, '7d')),
    habits.map((x) => {
      const n = days.filter((d) => log[d]?.[x.id]).length;
      return h('div', { class: 'hw-row', role: 'row' },
        h('span', { class: 'hw-name', role: 'rowheader' }, x.name),
        days.map((d) => {
          const on = !!log[d]?.[x.id];
          return h('span', { role: 'cell', class: `hw-cell ${on ? 'on' : ''}`, 'aria-label': `${x.name} ${formatDate(d)}: ${on ? 'done' : 'not checked'}` }, on ? icon('check', 12) : null);
        }),
        h('span', { class: 'hw-count', role: 'cell' }, `${n}/7`));
    }));
  const totalChecks = days.reduce((a, d) => a + habits.filter((x) => log[d]?.[x.id]).length, 0);
  return h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Last 7 days'), h('span', { class: 'muted small' }, `${totalChecks} check-ins`)),
    habits.length ? table : emptyState('habits', 'No habits enabled', null),
    h('p', { class: 'muted small' }, 'A summary, not a scorecard — missed days don\'t reset anything.'));
}

function manageHabits(ctx) {
  const { store } = ctx;
  let list = store.getHabits().map((x) => ({ ...x }));
  const host = h('div', { class: 'stack-sm' });
  const draw = () => {
    host.replaceChildren(...list.map((x, i) => {
      const name = h('input', { class: 'input', value: x.name, maxlength: '80', 'aria-label': 'Habit name', oninput: (e) => { x.name = e.target.value; } });
      return h('div', { class: `habit-edit ${x.enabled ? '' : 'disabled'}` },
        h('label', { class: 'check-line' }, h('input', { type: 'checkbox', checked: x.enabled, 'aria-label': `Enable ${x.name}`, onchange: (e) => { x.enabled = e.target.checked; draw(); } })),
        name,
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); } }, icon('up', 16)),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Move down', disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; draw(); } }, icon('down', 16)),
        h('button', {
          type: 'button', class: 'icon-btn', 'aria-label': `Remove ${x.name}`,
          onclick: () => { list = list.filter((y) => y !== x); draw(); },
        }, icon('trash', 16)));
    }));
  };
  draw();
  const newName = h('input', { class: 'input', placeholder: 'New habit, e.g. Journal', maxlength: '80' });
  const add = () => {
    const v = newName.value.trim();
    if (!v) return;
    list.push({ id: `h-${uid()}`, name: v, hint: '', enabled: true });
    newName.value = ''; draw();
  };
  newName.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  openModal({
    title: 'Edit habits',
    body: h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, 'Unchecked habits are hidden from daily lists. Removing a habit keeps its past check-ins in your data.'),
      host,
      h('div', { class: 'input-group' }, newName, h('button', { type: 'button', class: 'btn btn-secondary', onclick: add }, icon('plus', 16), 'Add'))),
    actions: [{ label: 'Cancel' }, {
      label: 'Save habits', kind: 'primary',
      onClick: () => {
        list = list.map((x) => ({ ...x, name: x.name.trim() })).filter((x) => x.name);
        if (store.saveHabits(list)) { toast('Habits updated', { kind: 'success' }); ctx.rerender(); return true; }
        return false;
      },
    }],
  });
}
