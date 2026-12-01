// Cardio entry form (modal), shared by the Habits page and recovery days.

import { h } from '../lib/dom.js';
import { CARDIO_TYPES } from '../data/program.js';
import { openModal, field, toast } from './components.js';
import { isISODate } from '../lib/dates.js';

export function openCardioForm(store, { entry, date, onSaved } = {}) {
  const e = entry || { date, type: 'Walk', duration: null, distance: null, distanceUnit: store.getSettings().units === 'kg' ? 'km' : 'mi', notes: '' };
  const dateIn = h('input', { class: 'input', type: 'date', value: e.date, required: true });
  const typeIn = h('select', { class: 'input' }, CARDIO_TYPES.map((t) => h('option', { value: t, selected: t === e.type }, t)));
  if (!CARDIO_TYPES.includes(e.type)) typeIn.appendChild(h('option', { value: e.type, selected: true }, e.type));
  const durIn = h('input', { class: 'input', type: 'number', inputmode: 'numeric', min: '0', max: '1440', step: '1', placeholder: 'e.g. 30', value: e.duration ?? '' });
  const distIn = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '0', step: '0.01', placeholder: 'Optional', value: e.distance ?? '' });
  const unitIn = h('select', { class: 'input input-unit', 'aria-label': 'Distance unit' }, ['mi', 'km'].map((u) => h('option', { value: u, selected: u === e.distanceUnit }, u)));
  const notesIn = h('textarea', { class: 'input', rows: 2, placeholder: 'How did it feel? Route, pace…' }, e.notes || '');
  const err = h('p', { class: 'form-error', hidden: true });

  const body = h('form', { class: 'stack', onsubmit: (ev) => ev.preventDefault() },
    h('div', { class: 'grid-2' }, field('Date', dateIn), field('Activity', typeIn)),
    h('div', { class: 'grid-2' },
      field('Duration (minutes)', durIn),
      field('Distance', h('div', { class: 'input-group' }, distIn, unitIn))),
    field('Notes', notesIn),
    err);

  openModal({
    title: entry ? 'Edit cardio' : 'Log cardio',
    body,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Save', kind: 'primary',
        onClick: () => {
          const duration = durIn.value === '' ? null : Number(durIn.value);
          const distance = distIn.value === '' ? null : Number(distIn.value);
          if (!isISODate(dateIn.value)) { err.textContent = 'Choose a valid date.'; err.hidden = false; return false; }
          if ((duration == null || duration <= 0) && (distance == null || distance <= 0)) { err.textContent = 'Enter a duration or a distance.'; err.hidden = false; return false; }
          const saved = store.saveCardio({ ...e, date: dateIn.value, type: typeIn.value, duration, distance, distanceUnit: unitIn.value, notes: notesIn.value.trim() });
          if (!saved) return false;
          toast('Cardio saved', { kind: 'success' });
          onSaved?.(saved);
          return true;
        },
      },
    ],
  });
}
