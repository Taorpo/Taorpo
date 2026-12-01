// Exercise library: search/filter, details with full history, custom exercises.

import { h, icon, debounce } from '../lib/dom.js';
import { WORKOUTS, CYCLE, MUSCLES, EQUIPMENT } from '../data/program.js';
import { uid } from '../lib/format.js';
import { isLoggedSet } from '../model/sessions.js';
import { pageHeader, emptyState, field, openModal, toast, confirmDialog, select } from '../ui/components.js';
import { exercisePanel } from '../ui/exercisePanel.js';
import { exerciseFigure } from '../ui/illustration.js';

const state = { q: '', muscle: 'all', equipment: 'all', show: 'all' };

function usage(exId, store) {
  const subs = store.getSubstitutions();
  const out = [];
  for (const key of CYCLE) {
    for (const slot of WORKOUTS[key].slots) {
      const active = subs[slot.id] || slot.exerciseId;
      if (active === exId) out.push({ workout: WORKOUTS[key], slot, substituted: !!subs[slot.id] });
    }
  }
  return out;
}

function loggedCounts(store) {
  const counts = new Map();
  for (const s of store.allSessions()) {
    for (const e of s.exercises) if (!e.skipped && e.sets.some(isLoggedSet)) counts.set(e.exerciseId, (counts.get(e.exerciseId) || 0) + 1);
  }
  return counts;
}

export function render(ctx) {
  if (ctx.params[0]) return detail(ctx, ctx.params[0]);
  const { store } = ctx;
  const page = h('div', { class: 'page' });
  page.append(pageHeader('Exercise library', 'Every exercise keeps its own history', h('button', { type: 'button', class: 'btn btn-primary', onclick: () => editCustom(ctx) }, icon('plus', 18), 'Custom exercise')));

  const counts = loggedCounts(store);
  const listEl = h('div', { class: 'lib-list' });
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search by name, muscle or equipment', value: state.q, 'aria-label': 'Search exercises' });
  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const items = store.allExercises().filter((e) => {
      if (q && !(`${e.name} ${e.muscle} ${e.equipment}`.toLowerCase().includes(q))) return false;
      if (state.muscle !== 'all' && e.muscle !== state.muscle) return false;
      if (state.equipment !== 'all' && e.equipment !== state.equipment) return false;
      if (state.show === 'program' && !usage(e.id, store).length) return false;
      if (state.show === 'custom' && !e.custom) return false;
      if (state.show === 'logged' && !counts.get(e.id)) return false;
      return true;
    }).sort((a, b) => {
      const ua = usage(a.id, store).length ? 0 : 1; const ub = usage(b.id, store).length ? 0 : 1;
      return ua - ub || a.name.localeCompare(b.name);
    });
    listEl.replaceChildren();
    if (!items.length) { listEl.append(emptyState('search', 'No exercises found', 'Try another search or add a custom exercise.')); return; }
    for (const e of items) {
      const u = usage(e.id, store);
      const n = counts.get(e.id) || 0;
      listEl.append(h('a', { class: 'lib-row', href: `#/library/${encodeURIComponent(e.id)}` },
        h('span', { class: 'lib-main' },
          h('strong', null, e.name),
          h('small', { class: 'muted' }, `${e.muscle} · ${e.equipment}${e.perSide ? ' · per side' : ''}${e.weighted === false ? ' · bodyweight' : ''}`),
          h('span', { class: 'tag-row' },
            u.map((x) => h('span', { class: 'tag' }, `${x.workout.short} ${x.slot.sets}×${x.slot.repMin}–${x.slot.repMax}`)),
            e.custom ? h('span', { class: 'tag tag-accent' }, 'Custom') : null)),
        h('span', { class: 'lib-count' }, n ? h('strong', null, String(n)) : null, n ? h('small', { class: 'muted' }, n === 1 ? 'session' : 'sessions') : null),
        icon('right', 16)));
    }
  };
  search.addEventListener('input', debounce(() => { state.q = search.value; draw(); }, 120));

  const usedMuscles = MUSCLES.filter((m) => store.allExercises().some((e) => e.muscle === m));
  const usedEquip = EQUIPMENT.filter((m) => store.allExercises().some((e) => e.equipment === m));
  page.append(h('div', { class: 'filter-row' },
    h('div', { class: 'search-wrap grow' }, icon('search', 18), search),
    h('label', { class: 'filter' }, h('span', null, 'Show'), select([
      { value: 'all', label: 'All exercises' }, { value: 'program', label: 'In my program' }, { value: 'logged', label: 'Logged' }, { value: 'custom', label: 'Custom' },
    ], state.show, (v) => { state.show = v; draw(); })),
    h('label', { class: 'filter' }, h('span', null, 'Muscle'), select([{ value: 'all', label: 'All muscles' }, ...usedMuscles.map((m) => ({ value: m, label: m }))], state.muscle, (v) => { state.muscle = v; draw(); })),
    h('label', { class: 'filter' }, h('span', null, 'Equipment'), select([{ value: 'all', label: 'All equipment' }, ...usedEquip.map((m) => ({ value: m, label: m }))], state.equipment, (v) => { state.equipment = v; draw(); }))));
  page.append(h('section', { class: 'card card-flush' }, listEl));
  draw();
  return page;
}

function detail(ctx, id) {
  const { store } = ctx;
  const settings = store.getSettings();
  const ex = store.getExercise(id);
  const page = h('div', { class: 'page' });
  const back = h('a', { class: 'back-link', href: '#/library' }, icon('left', 16), 'Library');
  if (!ex) {
    // Exercise deleted but history may exist — still show it.
    const hasHist = store.allSessions().some((s) => s.exercises.some((e) => e.exerciseId === id));
    page.append(back, pageHeader('Exercise not found', hasHist ? 'This custom exercise was removed, but its logged history is preserved.' : null));
    if (hasHist) page.append(exercisePanel(store, { id, name: id, weighted: true }, store.allSessions(), { unit: settings.units, startDate: settings.startDate }));
    return page;
  }
  const meta = store.getExerciseMeta(id);
  const u = usage(id, store);
  page.append(back, pageHeader(ex.name, `${ex.muscle} · ${ex.equipment}${ex.perSide ? ' · reps logged per side' : ''}${ex.weighted === false ? ' · bodyweight (no volume)' : ''}`,
    ex.custom ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => editCustom(ctx, ex) }, icon('edit', 16), 'Edit') : null));

  const figure = exerciseFigure(id);
  if (figure) page.append(h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Form guide'), h('span', { class: 'muted small' }, 'Start and finish positions')), figure));

  const notes = h('textarea', { class: 'input', rows: 3, placeholder: 'Personal notes — setup, seat position, cues that work for you' }, meta.notes || '');
  const saveNotes = debounce(() => { if (store.setExerciseMeta(id, { notes: notes.value.trim() })) noteState.textContent = 'Saved'; }, 500);
  const noteState = h('span', { class: 'muted small' });
  notes.addEventListener('input', () => { noteState.textContent = 'Saving…'; saveNotes(); });
  ctx.onLeave(() => saveNotes.flush());
  const urlIn = h('input', { class: 'input', type: 'url', placeholder: 'https://… (video or image of the movement)', value: meta.referenceUrl || '' });
  urlIn.addEventListener('change', () => {
    const v = urlIn.value.trim();
    if (v && !/^https?:\/\//i.test(v)) { toast('Link must start with http:// or https://', { kind: 'error' }); return; }
    if (store.setExerciseMeta(id, { referenceUrl: v })) { toast(v ? 'Reference link saved' : 'Reference link removed', { kind: 'success' }); ctx.rerender(); }
  });

  const subs = (ex.substitutes || []).map((s) => store.getExercise(s)).filter(Boolean);
  const info = h('div', { class: 'detail-grid' },
    h('section', { class: 'card' },
      h('h2', { class: 'card-title' }, 'How to perform'),
      ex.instructions?.length ? h('ol', { class: 'steps' }, ex.instructions.map((s) => h('li', null, s))) : h('p', { class: 'muted' }, 'No instructions added.'),
      meta.referenceUrl ? h('a', { class: 'btn btn-secondary btn-sm', href: meta.referenceUrl, target: '_blank', rel: 'noopener noreferrer' }, icon('link', 16), 'Open visual reference') : null,
      h('details', { class: 'mini-details' }, h('summary', null, meta.referenceUrl ? 'Change reference link' : 'Add a demonstration link'), urlIn)),
    h('section', { class: 'card' },
      h('h2', { class: 'card-title' }, 'In your program'),
      u.length
        ? h('div', { class: 'stack-sm' }, u.map((x) => h('div', { class: 'list-row' }, h('span', { class: `type-dot type-strength` }), h('span', { class: 'grow' }, h('strong', null, x.workout.name), h('small', { class: 'muted block' }, `${x.slot.sets} sets × ${x.slot.repMin}–${x.slot.repMax} reps${x.substituted ? ' · your substitution' : ''}`)))))
        : h('p', { class: 'muted small' }, 'Not part of the current program. You can add it to any workout or use it as a substitute.'),
      subs.length ? h('div', { class: 'stack-sm' }, h('div', { class: 'eyebrow' }, 'Substitutes'), h('div', { class: 'tag-row' }, subs.map((s) => h('a', { class: 'tag tag-link', href: `#/library/${encodeURIComponent(s.id)}` }, s.name)))) : null),
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Notes'), noteState), notes));
  page.append(info);
  page.append(h('h2', { class: 'section-title' }, 'Performance'));
  page.append(exercisePanel(store, ex, store.allSessions(), { unit: settings.units, startDate: settings.startDate }));
  return page;
}

function editCustom(ctx, existing) {
  const { store } = ctx;
  const e = existing || { id: `custom-${uid()}`, name: '', muscle: 'Other', equipment: 'Dumbbells', weighted: true, perSide: false, defaultSets: 3, repMin: 8, repMax: 12, instructions: [], substitutes: [] };
  const name = h('input', { class: 'input', value: e.name, placeholder: 'e.g. Cable crunch', maxlength: '120', required: true });
  const muscle = h('select', { class: 'input' }, MUSCLES.map((m) => h('option', { value: m, selected: m === e.muscle }, m)));
  const equip = h('select', { class: 'input' }, EQUIPMENT.map((m) => h('option', { value: m, selected: m === e.equipment }, m)));
  const weighted = h('select', { class: 'input' }, h('option', { value: 'yes', selected: e.weighted !== false }, 'Weight + reps'), h('option', { value: 'no', selected: e.weighted === false }, 'Reps only (bodyweight)'));
  const perSide = h('input', { type: 'checkbox', checked: e.perSide });
  const sets = h('input', { class: 'input', type: 'number', min: '1', max: '10', inputmode: 'numeric', value: e.defaultSets });
  const rmin = h('input', { class: 'input', type: 'number', min: '1', max: '100', inputmode: 'numeric', value: e.repMin });
  const rmax = h('input', { class: 'input', type: 'number', min: '1', max: '100', inputmode: 'numeric', value: e.repMax });
  const instr = h('textarea', { class: 'input', rows: 3, placeholder: 'One cue per line' }, (e.instructions || []).join('\n'));
  const subsSel = h('select', { class: 'input', multiple: true, size: '5', 'aria-label': 'Substitutes' },
    store.allExercises().filter((x) => x.id !== e.id).sort((a, b) => a.name.localeCompare(b.name)).map((x) => h('option', { value: x.id, selected: (e.substitutes || []).includes(x.id) }, x.name)));
  const err = h('p', { class: 'form-error', hidden: true });
  const body = h('form', { class: 'stack', onsubmit: (ev) => ev.preventDefault() },
    field('Name', name),
    h('div', { class: 'grid-2' }, field('Muscle group', muscle), field('Equipment', equip)),
    h('div', { class: 'grid-2' }, field('Logging', weighted), h('label', { class: 'check-line align-end' }, perSide, h('span', null, 'Reps logged per side'))),
    h('div', { class: 'grid-3' }, field('Default sets', sets), field('Reps min', rmin), field('Reps max', rmax)),
    field('Instructions', instr),
    field('Substitutes', subsSel, 'Ctrl/⌘-click or long-press to select several'),
    err);
  const actions = [{ label: 'Cancel' }];
  if (existing) {
    actions.unshift({
      label: 'Delete', kind: 'danger-ghost',
      onClick: async () => {
        const used = store.allSessions().some((s) => s.exercises.some((x) => x.exerciseId === e.id));
        const ok = await confirmDialog({
          title: `Delete ${e.name}?`,
          message: used ? 'This exercise has logged history. It will be hidden from the library, but every logged set is kept.' : 'It has no logged history and will be removed.',
          confirmLabel: used ? 'Hide exercise' : 'Delete', danger: true,
        });
        if (!ok) return false;
        if (used) store.saveCustomExercise({ ...e, archived: true }); else store.deleteCustomExercise(e.id);
        toast(used ? 'Exercise hidden — history kept' : 'Exercise deleted', { kind: 'success' });
        ctx.navigate('#/library');
        return true;
      },
    });
  }
  actions.push({
    label: existing ? 'Save changes' : 'Add exercise', kind: 'primary',
    onClick: () => {
      const nm = name.value.trim();
      if (!nm) { err.textContent = 'Give the exercise a name.'; err.hidden = false; name.focus(); return false; }
      if (store.allExercises().some((x) => x.id !== e.id && x.name.toLowerCase() === nm.toLowerCase())) { err.textContent = 'An exercise with this name already exists.'; err.hidden = false; return false; }
      const min = Number(rmin.value) || 8; const max = Number(rmax.value) || 12;
      const saved = store.saveCustomExercise({
        ...e, name: nm, muscle: muscle.value, equipment: equip.value, weighted: weighted.value === 'yes', perSide: perSide.checked,
        defaultSets: Number(sets.value) || 3, repMin: Math.min(min, max), repMax: Math.max(min, max),
        instructions: instr.value.split('\n').map((s) => s.trim()).filter(Boolean),
        substitutes: [...subsSel.selectedOptions].map((o) => o.value),
      });
      if (!saved) return false;
      toast(existing ? 'Exercise updated' : `${saved.name} added to your library`, { kind: 'success' });
      ctx.navigate(`#/library/${encodeURIComponent(saved.id)}`);
      if (existing) ctx.rerender();
      return true;
    },
  });
  openModal({ title: existing ? 'Edit custom exercise' : 'New custom exercise', body, actions });
}
