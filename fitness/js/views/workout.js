// Workout logger — built for use mid-session: big targets, previous performance
// inline, one tap to complete a set, autosave on every change.

import { h, icon, debounce } from '../lib/dom.js';
import { WORKOUTS, CYCLE, PROGRAM_LENGTH } from '../data/program.js';
import { isISODate, addDays, formatDate, relativeLabel } from '../lib/dates.js';
import { fmtNum, fmtSet, fmtDuration, convertWeight, roundWeight, plural } from '../lib/format.js';
import { programInfo } from '../model/program.js';
import {
  buildDraftSession, buildEntry, emptySet, sessionProgress, sessionHasData, previousPerformance,
  uncheckedFilledSets, isLoggedSet,
} from '../model/sessions.js';
import { exerciseHistory } from '../model/analytics.js';
import { toast, openModal, confirmDialog, progressBar, emptyState, field } from '../ui/components.js';
import { pickExercise } from '../ui/picker.js';
import { exerciseFigure, hasIllustration } from '../ui/illustration.js';
import { openCardioForm } from '../ui/cardioForm.js';
import { startRest, stop as stopRest } from '../ui/timer.js';
import { startDateCard } from './overview.js';

// Keeps an unsaved draft (e.g. a changed workout type) across re-renders.
let draftCache = { date: null, session: null };
// UI-only state per date: which exercise cards are collapsed / showing notes.
const uiState = { date: null, collapsed: new Set(), notesOpen: new Set() };

const parseNum = (v) => {
  if (v == null) return null;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function render(ctx) {
  const { store, today } = ctx;
  const date = ctx.params[0] && isISODate(ctx.params[0]) ? ctx.params[0] : today;
  const settings = store.getSettings();
  const info = programInfo(settings.startDate, date);
  if (uiState.date !== date) { uiState.date = date; uiState.collapsed = new Set(); uiState.notesOpen = new Set(); }

  const saved = store.getSession(date);
  let session;
  if (saved) session = structuredClone(saved);
  else if (draftCache.date === date && draftCache.session) session = draftCache.session;
  else session = buildDraftSession(store, date, info.workoutKey || 'rest');
  if (!saved) draftCache = { date, session };

  const unit = session.unit;
  const allSessions = store.allSessions();
  const workout = WORKOUTS[session.workoutKey] || { name: 'Workout', type: 'strength', slots: [] };

  // ---------------- persistence
  let dirty = false;
  const saveState = h('span', { class: 'save-state', 'aria-live': 'polite' });
  const setSaveState = (s) => {
    saveState.className = `save-state ${s}`;
    saveState.replaceChildren(
      s === 'saved' ? icon('check', 14) : null,
      s === 'saved' ? 'Saved' : s === 'pending' ? 'Saving…' : s === 'error' ? 'Not saved' : (session._draft ? 'Not started' : 'Saved'),
    );
  };
  setSaveState(session._draft ? 'idle' : 'saved');

  const persist = () => {
    if (!dirty) return true;
    if (session._draft && !sessionHasData(session)) { dirty = false; setSaveState('idle'); return true; }
    const wasDraft = session._draft;
    delete session._draft;
    const ok = store.saveSession(session);
    if (ok) {
      dirty = false;
      if (wasDraft) draftCache = { date: null, session: null };
      setSaveState('saved');
      updateSummary();
    } else {
      if (wasDraft) session._draft = true;
      setSaveState('error');
    }
    return ok;
  };
  const scheduleSave = debounce(persist, 450);
  const changed = () => { dirty = true; setSaveState('pending'); scheduleSave(); updateSummary(); };
  ctx.onLeave(() => scheduleSave.flush());

  // ---------------- header / date navigation
  const dayLabel = info.day != null && info.day >= 1 && info.day <= PROGRAM_LENGTH ? `Day ${info.day}` : info.before ? 'Before program' : info.after ? 'After program' : null;
  const go = (d) => { scheduleSave.flush(); ctx.navigate(`#/workout/${d}`); };
  const typeOptions = [...new Set(CYCLE)].map((k) => ({ value: k, label: WORKOUTS[k].type === 'rest' ? 'Rest / no workout' : WORKOUTS[k].name }));
  const typeSelect = h('select', { class: 'input input-compact', 'aria-label': 'Workout for this day' },
    typeOptions.map((o) => h('option', { value: o.value, selected: o.value === session.workoutKey }, o.label)));
  typeSelect.addEventListener('change', async () => {
    const key = typeSelect.value;
    if (sessionHasData(session)) {
      const ok = await confirmDialog({
        title: `Switch to ${WORKOUTS[key].name}?`,
        message: 'This day already has logged data. Switching the workout replaces it. Your other days and exercise history are not affected.',
        confirmLabel: 'Switch workout', danger: true,
      });
      if (!ok) { typeSelect.value = session.workoutKey; return; }
      scheduleSave.cancel();
      store.deleteSession(date);
    }
    draftCache = { date, session: buildDraftSession(store, date, key) };
    ctx.rerender();
  });

  const head = h('div', { class: 'workout-head' },
    h('div', { class: 'date-nav' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous day', onclick: () => go(addDays(date, -1)) }, icon('left')),
      h('div', { class: 'date-nav-mid' },
        h('div', { class: 'date-nav-title' }, [dayLabel, relativeLabel(date, today)].filter(Boolean).join(' · ')),
        h('div', { class: 'date-nav-sub' }, formatDate(date, { weekday: true, year: true }), info.phase ? ` · ${info.phase.name}` : '')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next day', onclick: () => go(addDays(date, 1)) }, icon('right'))),
    h('div', { class: 'workout-title-row' },
      h('div', null,
        h('h1', { class: 'page-title' }, workout.name),
        h('p', { class: 'page-sub' }, workout.focus || '',
          info.workoutKey && info.workoutKey !== session.workoutKey ? h('span', { class: 'tag tag-muted' }, `Scheduled: ${WORKOUTS[info.workoutKey].short}`) : null)),
      h('div', { class: 'workout-title-actions' },
        date !== today ? h('a', { class: 'btn btn-ghost btn-sm', href: '#/workout' }, 'Today') : null,
        typeSelect)));

  const page = h('div', { class: 'page workout-page' });
  if (!settings.startDate) page.append(startDateCard(ctx));
  page.append(head);

  // ---------------- summary strip (updates in place)
  const summaryText = h('span', { class: 'summary-text' });
  const summaryBar = h('div', { class: 'summary-bar' });
  const statusTag = h('span', { class: 'tag' });
  const summary = h('div', { class: 'workout-summary card' },
    h('div', { class: 'summary-row' }, summaryText, h('span', { class: 'summary-right' }, statusTag, saveState)),
    summaryBar);
  function updateSummary() {
    const p = sessionProgress(session);
    if (workout.type === 'strength') {
      summaryText.textContent = `${p.done} / ${p.total} sets · ${p.exercisesDone} / ${p.exercisesActive} exercises`;
      summaryBar.replaceChildren(progressBar(p.pct, 'Sets completed'));
    } else {
      const n = Object.keys(session.activities || {}).length;
      summaryText.textContent = workout.type === 'recovery' ? `${n} recovery ${n === 1 ? 'activity' : 'activities'} logged` : 'Rest day';
      summaryBar.replaceChildren();
    }
    statusTag.className = `tag ${session.status === 'completed' ? 'tag-done' : session._draft ? 'tag-muted' : 'tag-progress'}`;
    statusTag.textContent = session.status === 'completed' ? 'Completed' : session._draft ? 'Not started' : 'In progress';
  }

  if (workout.type === 'strength') page.append(summary);
  if (info.phase && workout.type === 'strength') {
    page.append(h('details', { class: 'guidance' },
      h('summary', null, icon('info', 16), `${info.phase.name} phase guidance`),
      h('p', null, info.phase.guidance)));
  }

  // ---------------- strength logger
  const listEl = h('div', { class: 'exercise-list' });

  function prevFor(entry) {
    const prev = previousPerformance(allSessions, entry.exerciseId, date);
    if (!prev) return null;
    return { ...prev, sets: prev.sets.map((s) => ({ ...s, weight: s.weight == null ? null : roundWeight(convertWeight(s.weight, prev.unit, unit)) })) };
  }

  function placeholderFor(entry, idx, prev) {
    // Prefer the previous set in this session, else the same set last time.
    for (let i = idx - 1; i >= 0; i--) {
      const s = entry.sets[i];
      if (s.done && s.reps != null) return { weight: s.weight, reps: s.reps };
    }
    const p = prev?.sets[idx] || prev?.sets[prev.sets.length - 1];
    return p ? { weight: p.weight, reps: p.reps } : { weight: null, reps: null };
  }

  function renderCard(entry, index) {
    const ex = store.getExercise(entry.exerciseId) || { id: entry.exerciseId, name: entry.name || entry.exerciseId, weighted: true, muscle: '', equipment: '', substitutes: [] };
    const weighted = ex.weighted !== false;
    const prev = prevFor(entry);
    const doneCount = entry.sets.filter((s) => s.done).length;
    const complete = entry.sets.length > 0 && doneCount === entry.sets.length;
    const collapsed = uiState.collapsed.has(entry.id) || entry.skipped;
    const step = unit === 'kg' ? 2.5 : 5;
    const original = entry.originalExerciseId ? store.getExercise(entry.originalExerciseId) : null;
    const rx = entry.repMin ? `${entry.targetSets ?? entry.sets.length} × ${entry.repMin}${entry.repMax && entry.repMax !== entry.repMin ? `–${entry.repMax}` : ''}${ex.perSide ? ' / side' : ''}` : `${entry.sets.length} sets`;

    const cardEl = h('article', { class: `ex-card ${complete ? 'complete' : ''} ${entry.skipped ? 'skipped' : ''} ${collapsed ? 'collapsed' : ''}`, 'data-entry': entry.id });
    const rerenderCard = () => { const fresh = renderCard(entry, index); cardEl.replaceWith(fresh); };

    const toggleCollapse = () => {
      if (entry.skipped) return;
      if (uiState.collapsed.has(entry.id)) uiState.collapsed.delete(entry.id); else uiState.collapsed.add(entry.id);
      rerenderCard();
    };

    const header = h('div', { class: 'ex-head' },
      h('button', { type: 'button', class: 'ex-head-main', 'aria-expanded': String(!collapsed), onclick: toggleCollapse },
        h('span', { class: `ex-num ${complete ? 'done' : ''}` }, complete ? icon('check', 16) : String(index + 1)),
        h('span', { class: 'ex-title' },
          h('span', { class: 'ex-name' }, ex.name),
          h('span', { class: 'ex-rx' }, entry.skipped ? 'Skipped' : `${rx} · ${doneCount}/${entry.sets.length} done`,
            original ? h('span', { class: 'tag tag-muted' }, `Replaces ${original.name}`) : null))),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': `Options for ${ex.name}`, onclick: () => openMenu() }, icon('more')));
    cardEl.append(header);

    if (entry.skipped) {
      cardEl.append(h('div', { class: 'ex-skipped' }, h('span', { class: 'muted' }, 'Skipped for this session.'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { entry.skipped = false; changed(); rerenderCard(); } }, 'Undo skip')));
      return cardEl;
    }
    if (collapsed) return cardEl;

    // previous performance
    cardEl.append(h('div', { class: 'prev' },
      h('span', { class: 'prev-label' }, icon('history', 14), prev ? `Last · ${formatDate(prev.date)}` : 'Previous'),
      prev
        ? h('span', { class: 'prev-sets' }, prev.sets.map((s, i) => h('span', { class: 'prev-set' }, `${i + 1}: ${fmtSet(s, unit, weighted)}`)))
        : h('span', { class: 'prev-sets muted' }, 'First time logging this exercise')));

    const table = h('div', { class: `sets ${weighted ? '' : 'no-weight'}` },
      h('div', { class: 'sets-head', 'aria-hidden': 'true' },
        h('span', null, 'Set'),
        weighted ? h('span', null, `Weight (${unit})`) : null,
        h('span', null, ex.perSide ? 'Reps / side' : 'Reps'),
        h('span', null, 'Done')));

    entry.sets.forEach((set, i) => {
      const ph = placeholderFor(entry, i, prev);
      const wIn = h('input', {
        class: 'num-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next',
        'aria-label': `Set ${i + 1} weight in ${unit}`, value: set.weight ?? '', placeholder: ph.weight != null ? String(roundWeight(ph.weight)) : '—',
      });
      const rIn = h('input', {
        class: 'num-input', type: 'text', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done',
        'aria-label': `Set ${i + 1} reps`, value: set.reps ?? '', placeholder: ph.reps != null ? String(ph.reps) : (entry.repMin ? String(entry.repMin) : '—'),
      });
      wIn.addEventListener('input', () => { set.weight = parseNum(wIn.value); changed(); });
      rIn.addEventListener('input', () => { const n = parseNum(rIn.value); set.reps = n == null ? null : Math.round(n); changed(); });
      wIn.addEventListener('focus', () => wIn.select());
      rIn.addEventListener('focus', () => rIn.select());
      wIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); rIn.focus(); } });
      rIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); toggleDone(); } });

      const stepper = (input, delta, kind) => h('button', {
        type: 'button', class: 'step', tabindex: '-1', 'aria-label': `${delta > 0 ? 'Increase' : 'Decrease'} ${kind}`,
        onclick: () => {
          const base = parseNum(input.value) ?? parseNum(input.placeholder) ?? 0;
          const next = Math.max(0, Math.round((base + delta) * 100) / 100);
          input.value = kind === 'reps' ? String(Math.round(next)) : String(roundWeight(next));
          input.dispatchEvent(new Event('input'));
        },
      }, icon(delta > 0 ? 'plus' : 'minus', 16));

      const doneBtn = h('button', {
        type: 'button', class: `done-btn ${set.done ? 'on' : ''}`, 'aria-pressed': String(set.done), 'aria-label': `Mark set ${i + 1} ${set.done ? 'not done' : 'done'}`,
        onclick: () => toggleDone(),
      }, icon('check', 20));

      function toggleDone() {
        if (!set.done) {
          // Empty fields accept the shown placeholder (last time / previous set) in one tap.
          if (set.reps == null && ph.reps != null) set.reps = ph.reps;
          if (weighted && set.weight == null && ph.weight != null) set.weight = ph.weight;
          if (set.reps == null || set.reps <= 0) { rIn.focus(); toast('Enter reps for this set', { timeout: 1800 }); return; }
          set.done = true;
          const next = entry.sets[i + 1];
          if (next && !next.done && next.weight == null && set.weight != null) next.weight = set.weight;
          const rt = store.getSettings().restTimer;
          const p = sessionProgress(session);
          if (rt.enabled && rt.autoStart && p.done < p.total) startRest(rt.seconds);
          if (entry.sets.every((s) => s.done)) uiState.collapsed.add(entry.id);
        } else {
          set.done = false;
        }
        changed();
        rerenderCard();
        if (set.done && !entry.sets.every((s) => s.done)) {
          // Move focus to the next set's reps so the keyboard flow continues.
          requestAnimationFrame(() => {
            const nextRow = document.querySelector(`[data-entry="${entry.id}"] .set-row[data-idx="${i + 1}"] .num-input`);
            if (nextRow && document.activeElement && document.activeElement.classList.contains('num-input')) nextRow.focus();
          });
        }
      }

      const row = h('div', { class: `set-row ${set.done ? 'done' : ''}`, 'data-idx': String(i) },
        h('button', { type: 'button', class: `set-num ${set.note ? 'has-note' : ''}`, 'aria-label': `Set ${i + 1} options`, onclick: () => openSetMenu(set, i) }, String(i + 1)),
        weighted ? h('div', { class: 'num-field' }, stepper(wIn, -step, 'weight'), wIn, stepper(wIn, step, 'weight')) : null,
        h('div', { class: 'num-field' }, stepper(rIn, -1, 'reps'), rIn, stepper(rIn, 1, 'reps')),
        doneBtn);
      table.append(row);
      if (set.note) table.append(h('div', { class: 'set-note' }, icon('note', 14), set.note));
    });
    cardEl.append(table);

    const notesOpen = uiState.notesOpen.has(entry.id) || !!entry.notes;
    const notesEl = h('textarea', { class: 'input ex-notes', rows: 2, placeholder: 'Exercise notes — setup, seat height, how it felt…', 'aria-label': `${ex.name} notes` }, entry.notes || '');
    notesEl.addEventListener('input', () => { entry.notes = notesEl.value; changed(); });

    cardEl.append(h('div', { class: 'ex-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { entry.sets.push(emptySet()); changed(); rerenderCard(); } }, icon('plus', 16), 'Add set'),
      entry.sets.length > 0 ? h('button', {
        type: 'button', class: 'btn btn-ghost btn-sm',
        onclick: async () => {
          const last = entry.sets[entry.sets.length - 1];
          if ((last.done || last.reps != null) && !(await confirmDialog({ title: 'Remove last set?', message: `Set ${entry.sets.length} has logged values. Remove it?`, confirmLabel: 'Remove set', danger: true }))) return;
          entry.sets.pop(); changed(); rerenderCard();
        },
      }, icon('minus', 16), 'Remove set') : null,
      !notesOpen ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { uiState.notesOpen.add(entry.id); rerenderCard(); } }, icon('note', 16), 'Note') : null,
      (hasIllustration(ex.id) || ex.instructions?.length) ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: showForm }, icon('info', 16), 'Form') : null,
      h('a', { class: 'btn btn-ghost btn-sm', href: `#/library/${encodeURIComponent(ex.id)}` }, icon('chart', 16), 'History')));
    if (notesOpen) cardEl.append(notesEl);
    return cardEl;

    // ---- menus
    function openMenu() {
      const item = (ic, label, fn, cls = '') => h('button', { type: 'button', class: `menu-item ${cls}`, onclick: () => { m.close(); fn(); } }, icon(ic, 18), label);
      const m = openModal({
        title: ex.name,
        size: 'modal-sm',
        body: h('div', { class: 'menu' },
          item('swap', 'Swap exercise', swap),
          item('skip', entry.skipped ? 'Undo skip' : 'Skip this exercise', () => { entry.skipped = !entry.skipped; changed(); rerenderCard(); }),
          item('plus', 'Add a set', () => { entry.sets.push(emptySet()); changed(); rerenderCard(); }),
          (hasIllustration(ex.id) || ex.instructions?.length) ? item('info', 'Form guide', showForm) : null,
          item('history', 'Recent history', quickHistory),
          item('book', 'Exercise details', () => ctx.navigate(`#/library/${encodeURIComponent(ex.id)}`)),
          index > 0 ? item('up', 'Move up', () => move(-1)) : null,
          index < session.exercises.length - 1 ? item('down', 'Move down', () => move(1)) : null,
          !entry.slotId ? item('trash', 'Remove from workout', removeEntry, 'danger') : null),
      });
    }

    function move(dir) {
      const arr = session.exercises; const j = index + dir;
      [arr[index], arr[j]] = [arr[j], arr[index]];
      changed(); renderList();
    }

    async function removeEntry() {
      if (entry.sets.some(isLoggedSet) && !(await confirmDialog({ title: 'Remove exercise?', message: 'Its logged sets for this day will be removed.', confirmLabel: 'Remove', danger: true }))) return;
      session.exercises.splice(index, 1); changed(); renderList();
    }

    function swap() {
      const slot = entry.slotId ? workout.slots.find((s) => s.id === entry.slotId) : null;
      const baseId = entry.originalExerciseId || entry.exerciseId;
      const base = store.getExercise(baseId);
      let remember = false;
      const rememberEl = slot ? h('label', { class: 'check-line' },
        h('input', { type: 'checkbox', onchange: (e) => { remember = e.target.checked; } }),
        h('span', null, `Use for future ${workout.name} workouts`)) : null;
      const restore = entry.originalExerciseId ? h('button', {
        type: 'button', class: 'btn btn-secondary btn-sm',
        onclick: () => { picker.close(); applySwap(base, true); },
      }, icon('history', 16), `Restore ${base?.name || 'original'}`) : null;
      const picker = pickExercise(store, {
        title: 'Swap exercise',
        suggested: [...new Set([...(base?.substitutes || []), ...(ex.substitutes || [])])].filter((id) => id !== entry.exerciseId && id !== baseId),
        excludeIds: [entry.exerciseId],
        extra: h('div', { class: 'stack-sm' }, h('p', { class: 'muted small' }, 'History stays with each exercise — swapping never merges or erases records.'), rememberEl, restore),
        onPick: (picked) => applySwap(picked, false),
      });
      async function applySwap(picked, isRestore) {
        if (!picked) return;
        if (entry.sets.some(isLoggedSet)) {
          const ok = await confirmDialog({ title: `Swap to ${picked.name}?`, message: 'Sets already logged in this card will be recorded under the new exercise.', confirmLabel: 'Swap' });
          if (!ok) return;
        }
        entry.exerciseId = picked.id;
        entry.name = picked.name;
        entry.originalExerciseId = picked.id === baseId ? null : baseId;
        if (!picked.weighted) entry.sets.forEach((s) => { s.weight = null; });
        if (slot && (remember || isRestore)) store.setSubstitution(slot.id, isRestore ? null : picked.id);
        changed(); rerenderCard();
        toast(isRestore ? `Restored ${picked.name}` : `Swapped to ${picked.name}${remember ? ' for future workouts' : ''}`, { kind: 'success' });
      }
    }

    function showForm() {
      const fig = exerciseFigure(ex.id);
      openModal({
        title: ex.name,
        size: 'modal-wide',
        body: h('div', { class: 'stack' },
          fig,
          ex.instructions?.length ? h('ol', { class: 'steps' }, ex.instructions.map((s) => h('li', null, s))) : null,
          !fig && !ex.instructions?.length ? h('p', { class: 'muted' }, 'No form notes for this exercise yet.') : null),
        actions: [{ label: 'Exercise details', onClick: () => ctx.navigate(`#/library/${encodeURIComponent(ex.id)}`) }, { label: 'Close', kind: 'primary' }],
      });
    }

    function quickHistory() {
      const hist = exerciseHistory(store.allSessions(), ex.id, unit, { weighted }).filter((r) => r.date !== date).slice(-5).reverse();
      openModal({
        title: `${ex.name} — recent`,
        body: hist.length ? h('div', { class: 'hist-list' }, hist.map((r) => h('div', { class: 'hist-item' },
          h('div', { class: 'hist-date' }, formatDate(r.date, { weekday: true }), h('span', { class: 'muted' }, ` · ${WORKOUTS[r.workoutKey]?.short || ''}`)),
          h('div', { class: 'hist-sets' }, r.sets.map((s) => h('span', { class: 'chip' }, fmtSet(s, unit, weighted)))),
          r.notes ? h('p', { class: 'muted small' }, r.notes) : null)))
          : emptyState('history', 'No earlier sessions', 'Logged sets for this exercise will appear here.'),
        actions: [{ label: 'Full history', kind: 'secondary', onClick: () => ctx.navigate(`#/library/${encodeURIComponent(ex.id)}`) }, { label: 'Close', kind: 'primary' }],
      });
    }
  }

  function openSetMenu(set, i) {
    const note = h('textarea', { class: 'input', rows: 2, placeholder: 'e.g. paused reps, felt easy, left shoulder tight' }, set.note || '');
    const entry = session.exercises.find((e) => e.sets.includes(set));
    const m = openModal({
      title: `Set ${i + 1}`,
      size: 'modal-sm',
      body: h('div', { class: 'stack' }, field('Set note', note),
        h('button', {
          type: 'button', class: 'btn btn-danger-ghost',
          onclick: async () => {
            m.close();
            if ((set.done || set.reps != null) && !(await confirmDialog({ title: `Remove set ${i + 1}?`, message: 'This set has logged values.', confirmLabel: 'Remove', danger: true }))) return;
            entry.sets.splice(i, 1); changed(); renderList();
          },
        }, icon('trash', 16), 'Remove this set')),
      actions: [{ label: 'Cancel' }, { label: 'Save note', kind: 'primary', onClick: () => { set.note = note.value.trim(); changed(); renderList(); } }],
    });
  }

  function renderList() {
    listEl.replaceChildren(...session.exercises.map((e, i) => renderCard(e, i)));
    if (!session.exercises.length) listEl.append(emptyState('dumbbell', 'No exercises', 'Add an exercise from the library to start logging.'));
  }

  // ---------------- session-level actions
  const notesEl = h('textarea', { class: 'input', rows: 3, placeholder: 'Session notes — energy, sleep, gym, anything worth remembering', 'aria-label': 'Session notes' }, session.notes || '');
  notesEl.addEventListener('input', () => { session.notes = notesEl.value; changed(); });

  async function finish() {
    if (workout.type === 'strength') {
      const pending = uncheckedFilledSets(session);
      if (pending.length) {
        const mark = await new Promise((resolve) => openModal({
          title: 'Unchecked sets',
          size: 'modal-sm',
          body: h('p', { class: 'muted' }, `${plural(pending.length, 'set')} ${pending.length === 1 ? 'has' : 'have'} reps entered but ${pending.length === 1 ? 'isn\'t' : 'aren\'t'} marked done. Only completed sets count toward history and analytics.`),
          onClose: (v) => resolve(v),
          actions: [{ label: 'Leave unchecked', value: 'leave' }, { label: 'Mark complete', kind: 'primary', value: 'mark' }],
        }));
        if (mark == null) return;
        if (mark === 'mark') pending.forEach((s) => { s.done = true; });
      }
    }
    session.status = 'completed';
    session.completedAt = new Date().toISOString();
    dirty = true;
    if (session._draft) delete session._draft;
    scheduleSave.cancel();
    if (persist()) {
      stopRest();
      store.setHabit(date, 'training', true);
      toast(`${workout.name} saved as completed`, { kind: 'success' });
      ctx.rerender();
    }
  }

  function saveNow() {
    scheduleSave.cancel();
    if (session._draft && !sessionHasData(session)) { toast('Nothing logged yet — enter a set first.'); return; }
    dirty = true;
    if (persist()) toast(session.status === 'completed' ? 'Changes saved' : 'Workout saved — you can continue later', { kind: 'success' });
  }

  async function reopen() {
    session.status = 'in_progress'; session.completedAt = null; dirty = true;
    persist(); toast('Workout reopened for editing'); ctx.rerender();
  }

  async function del() {
    const ok = await confirmDialog({ title: 'Delete this workout record?', message: `Removes everything logged for ${formatDate(date, { weekday: true, year: true })}. Other days are not affected.`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    scheduleSave.cancel();
    const backup = structuredClone(store.getSession(date));
    if (store.deleteSession(date)) {
      draftCache = { date: null, session: null };
      toast('Workout record deleted', { action: { label: 'Undo', onClick: () => { store.saveSession(backup); ctx.rerender(); } } });
      ctx.rerender();
    }
  }

  const footer = h('div', { class: 'workout-footer' },
    !session._draft ? h('button', { type: 'button', class: 'btn btn-ghost btn-danger-text', onclick: del }, icon('trash', 16), 'Delete') : h('span'),
    h('div', { class: 'footer-right' },
      h('button', { type: 'button', class: 'btn btn-secondary', onclick: saveNow }, 'Save'),
      session.status === 'completed'
        ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: reopen }, 'Reopen')
        : h('button', { type: 'button', class: 'btn btn-primary', onclick: finish }, icon('flag', 16), workout.type === 'recovery' ? 'Mark recovery done' : 'Finish workout')));

  if (workout.type === 'strength') {
    renderList();
    page.append(listEl,
      h('button', {
        type: 'button', class: 'btn btn-secondary btn-block add-ex',
        onclick: () => pickExercise(store, {
          title: 'Add exercise',
          excludeIds: session.exercises.map((e) => e.exerciseId),
          onPick: (ex) => {
            session.exercises.push(buildEntry(ex, { sets: ex.defaultSets || 3, repMin: ex.repMin, repMax: ex.repMax }));
            changed(); renderList();
            toast(`${ex.name} added`, { kind: 'success' });
          },
        }),
      }, icon('plus', 18), 'Add exercise'),
      h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Session notes'), notesEl),
      footer);
  } else if (workout.type === 'recovery') {
    page.append(summary, recoveryView());
  } else {
    page.append(restView());
  }
  updateSummary();
  return page;

  // ---------------- recovery & rest days
  function cardioForDay() {
    const list = store.listCardio().filter((c) => c.date === date);
    return h('div', { class: 'stack-sm' },
      list.map((c) => h('div', { class: 'list-row' }, icon('walk', 18),
        h('span', { class: 'grow' }, `${c.type} · ${fmtDuration(c.duration)}${c.distance ? ` · ${fmtNum(c.distance, { decimals: 2 })} ${c.distanceUnit}` : ''}`))),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => openCardioForm(store, { date, onSaved: () => ctx.rerender() }) }, icon('plus', 16), 'Log walk or cardio'));
  }

  function recoveryView() {
    const acts = workout.activities.map((a) => {
      const on = !!session.activities[a.id];
      const btn = h('button', {
        type: 'button', class: `check-card ${on ? 'on' : ''}`, 'aria-pressed': String(on),
        onclick: () => {
          if (session.activities[a.id]) delete session.activities[a.id]; else session.activities[a.id] = true;
          btn.classList.toggle('on'); btn.setAttribute('aria-pressed', String(!!session.activities[a.id]));
          changed();
        },
      }, h('span', { class: 'check-box' }, icon('check', 16)), h('span', null, h('strong', null, a.label), h('small', null, a.hint)));
      return btn;
    });
    return h('div', { class: 'stack' },
      h('section', { class: 'card' },
        h('h2', { class: 'card-title' }, 'Recovery activities'),
        h('p', { class: 'muted small' }, 'Everything here is optional. Easy movement helps you feel ready for the next session.'),
        h('div', { class: 'check-grid' }, acts)),
      h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Cardio & walks'), cardioForDay()),
      h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Notes'), notesEl),
      footer);
  }

  function restView() {
    const label = info.before ? 'The program hasn\'t started yet' : 'Rest day';
    const text = info.before
      ? `Your program starts ${formatDate(settings.startDate, { weekday: true })}. You can still log a session here — pick a workout above.`
      : 'No scheduled lifting today. Rest, recover and go about your normal day. If you want to train anyway, pick a workout from the menu above.';
    return h('div', { class: 'stack' },
      h('section', { class: 'card rest-card' }, h('div', { class: 'rest-icon-lg' }, icon('moon', 28)), h('h2', null, label), h('p', { class: 'muted' }, text)),
      h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Cardio & walks'), cardioForDay()),
      h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Notes'), notesEl,
        !session._draft ? h('div', { class: 'row-end' }, h('button', { type: 'button', class: 'btn btn-ghost btn-danger-text btn-sm', onclick: del }, 'Delete notes')) : null));
  }
}
