// Searchable exercise picker used for substitutions and adding exercises.

import { h, icon } from '../lib/dom.js';
import { openModal } from './components.js';

export function pickExercise(store, { title = 'Choose exercise', suggested = [], excludeIds = [], extra, onPick }) {
  const all = store.allExercises().filter((e) => !excludeIds.includes(e.id));
  const suggestedEx = suggested.map((id) => store.getExercise(id)).filter((e) => e && !excludeIds.includes(e.id));
  const list = h('div', { class: 'pick-list' });
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search exercises…', 'aria-label': 'Search exercises', autocomplete: 'off' });

  const row = (e) => h('button', {
    type: 'button', class: 'pick-row',
    onclick: () => { modal.close(); onPick(e); },
  }, h('span', { class: 'pick-name' }, e.name), h('span', { class: 'pick-meta' }, `${e.muscle} · ${e.equipment}${e.custom ? ' · Custom' : ''}`));

  const draw = () => {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren();
    if (!q && suggestedEx.length) {
      list.append(h('div', { class: 'pick-group' }, 'Suggested substitutes'), ...suggestedEx.map(row), h('div', { class: 'pick-group' }, 'All exercises'));
    }
    const matches = all.filter((e) => !q || e.name.toLowerCase().includes(q) || e.muscle.toLowerCase().includes(q) || e.equipment.toLowerCase().includes(q));
    if (!matches.length) list.append(h('p', { class: 'muted pad' }, 'No exercises match. Add a custom exercise from the Library.'));
    else list.append(...matches.sort((a, b) => a.name.localeCompare(b.name)).map(row));
  };
  search.addEventListener('input', draw);
  draw();
  const modal = openModal({ title, body: h('div', { class: 'stack' }, extra || null, h('div', { class: 'search-wrap' }, icon('search', 18), search), list) });
  setTimeout(() => { if (matchMedia('(hover: hover)').matches) search.focus(); }, 50);
  return modal;
}
