// Settings: program, units, appearance, rest timer, backup/restore, reset.

import { h, icon } from '../lib/dom.js';
import { PROGRAM_LENGTH } from '../data/program.js';
import { formatDate, isISODate, todayISO } from '../lib/dates.js';
import { programInfo, dateForDay } from '../model/program.js';
import { buildExport, parseBackup, mergeData, buildWorkoutCSV } from '../model/backup.js';
import { pageHeader, segmented, toggle, toast, confirmDialog, openModal, downloadFile, pickFile, field } from '../ui/components.js';
import { requestPersistentStorage } from './overview.js';

function section(title, desc, ...children) {
  return h('section', { class: 'card settings-section' },
    h('h2', { class: 'card-title' }, title),
    desc ? h('p', { class: 'muted small' }, desc) : null,
    ...children);
}

function settingRow(label, hint, control) {
  return h('div', { class: 'setting-row' }, h('div', { class: 'setting-text' }, h('strong', null, label), hint ? h('small', { class: 'muted' }, hint) : null), h('div', { class: 'setting-control' }, control));
}

export function render(ctx) {
  const { store, today } = ctx;
  const s = store.getSettings();
  const page = h('div', { class: 'page settings-page' });
  page.append(pageHeader('Settings', 'Your data is stored on this device in this browser'));

  // ---------- program
  const dateIn = h('input', { class: 'input', type: 'date', value: s.startDate || today, 'aria-label': 'Program start date' });
  const info = s.startDate ? programInfo(s.startDate, today) : null;
  page.append(section('Program', null,
    settingRow('Start date', s.startDate ? `Day 1 = ${formatDate(s.startDate, { weekday: true, year: true })} · Day ${PROGRAM_LENGTH} = ${formatDate(dateForDay(s.startDate, PROGRAM_LENGTH), { weekday: true, year: true })}` : 'Not set',
      h('div', { class: 'input-group' }, dateIn, h('button', {
        type: 'button', class: 'btn btn-secondary',
        onclick: async () => {
          const v = dateIn.value;
          if (!isISODate(v)) { toast('Choose a valid date', { kind: 'error' }); return; }
          if (v === s.startDate) return;
          if (s.startDate && !(await confirmDialog({
            title: 'Change start date?',
            message: 'Program days and scheduled workouts will be recalculated from the new date. Logged workouts keep their actual dates — nothing is deleted.',
            confirmLabel: 'Change date',
          }))) return;
          if (store.updateSettings({ startDate: v })) { requestPersistentStorage(); toast('Start date updated', { kind: 'success' }); ctx.rerender(); }
        },
      }, 'Save'))),
    info ? settingRow('Current position', null, h('span', { class: 'tag' }, info.before ? 'Not started' : info.after ? 'Complete' : `Day ${info.day} · ${info.phase.name}`)) : null,
    s.startDate ? settingRow('Restart program', 'Start a fresh 75 days from today. All workout history, habits and records are kept.', h('button', {
      type: 'button', class: 'btn btn-secondary',
      onclick: async () => {
        if (!(await confirmDialog({ title: 'Restart the program today?', message: `Day 1 becomes ${formatDate(todayISO(), { weekday: true, year: true })}. Your existing logs stay in your history.`, confirmLabel: 'Restart program' }))) return;
        store.saveSnapshot('Before restarting program');
        if (store.updateSettings({ startDate: todayISO() })) { toast('Program restarted — Day 1 is today', { kind: 'success' }); ctx.rerender(); }
      },
    }, 'Restart')) : null));

  // ---------- preferences
  page.append(section('Preferences', null,
    settingRow('Units', 'Changing units converts how weights are displayed. Each workout keeps the unit it was logged in.',
      segmented([{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }], s.units, (v) => { store.updateSettings({ units: v }); toast(`Units set to ${v}`, { kind: 'success' }); }, { ariaLabel: 'Units' })),
    settingRow('Appearance', null,
      segmented([{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }], s.theme, (v) => store.updateSettings({ theme: v }), { ariaLabel: 'Appearance' }))));

  // ---------- rest timer
  const secs = h('select', { class: 'input input-compact', 'aria-label': 'Rest duration', onchange: (e) => store.updateSettings({ restTimer: { seconds: Number(e.target.value) } }) },
    [30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((n) => h('option', { value: n, selected: n === s.restTimer.seconds }, n < 60 ? `${n} s` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')} min`)));
  page.append(section('Rest timer', 'Optional. Starts when you tick off a set; you can always dismiss it.',
    settingRow('Enable rest timer', null, toggle(s.restTimer.enabled, (v) => store.updateSettings({ restTimer: { enabled: v } }))),
    settingRow('Start automatically', 'When a set is marked done', toggle(s.restTimer.autoStart, (v) => store.updateSettings({ restTimer: { autoStart: v } }))),
    settingRow('Default rest', null, secs)));

  // ---------- data
  const counts = store.counts();
  const snap = store.getSnapshotInfo();
  page.append(section('Backup & restore', `${counts.sessions} workout records · ${counts.cardio} cardio entries · ${counts.habitDays} habit days · ${counts.customExercises} custom exercises.`,
    h('div', { class: 'btn-row' },
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: async () => {
          const saved = await downloadFile(`fitness-command-center-backup-${todayISO()}.json`, JSON.stringify(buildExport(store), null, 2), 'application/json');
          if (saved) toast('Backup saved', { kind: 'success' });
        },
      }, icon('download', 16), 'Export all data (JSON)'),
      h('button', {
        type: 'button', class: 'btn btn-secondary',
        onclick: async () => {
          if (!counts.sessions) { toast('No workouts to export yet'); return; }
          const saved = await downloadFile(`fitness-command-center-workouts-${todayISO()}.csv`, buildWorkoutCSV(store), 'text/csv');
          if (saved) toast('Workout CSV saved', { kind: 'success' });
        },
      }, icon('download', 16), 'Export workouts (CSV)'),
      h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => importFlow(ctx) }, icon('upload', 16), 'Import backup')),
    snap ? h('div', { class: 'snapshot-row' },
      h('span', { class: 'muted small' }, `Restore point: ${snap.reason} · ${new Date(snap.savedAt).toLocaleString()} · ${snap.sessions} workouts`),
      h('button', {
        type: 'button', class: 'btn btn-ghost btn-sm',
        onclick: async () => {
          if (!(await confirmDialog({ title: 'Restore this restore point?', message: 'Your current data will be replaced by the restore point. The current data becomes the new restore point, so this can be undone.', confirmLabel: 'Restore', danger: true }))) return;
          if (store.restoreSnapshot()) toast('Restore point applied', { kind: 'success' });
        },
      }, 'Restore')) : null,
    settingRow('Persistent storage', 'Asks the browser not to clear this app\'s data under storage pressure.', h('button', {
      type: 'button', class: 'btn btn-ghost btn-sm',
      onclick: async () => {
        try {
          const ok = await navigator.storage?.persist?.();
          toast(ok ? 'Storage marked as persistent' : 'The browser declined; keep regular backups', { kind: ok ? 'success' : 'info' });
        } catch { toast('Not supported in this browser'); }
      },
    }, 'Request'))));

  // ---------- danger zone
  page.append(section('Reset', null,
    settingRow('Delete all data', 'Permanently removes every workout, habit, cardio entry, custom exercise and setting from this device. A restore point is kept until you overwrite it.', h('button', {
      type: 'button', class: 'btn btn-danger',
      onclick: async () => {
        const ok = await confirmDialog({ title: 'Delete all data?', message: 'Export a backup first if you might want this data again.', confirmLabel: 'Delete everything', danger: true, requireText: 'RESET' });
        if (!ok) return;
        store.saveSnapshot('Before deleting all data');
        store.clearAll();
        toast('All data deleted', { kind: 'success' });
        ctx.navigate('#/');
      },
    }, icon('trash', 16), 'Delete all data'))));

  page.append(h('p', { class: 'muted small center' }, 'Fitness Command Center · data schema v1 · works offline once loaded'));
  return page;
}

async function importFlow(ctx) {
  const { store } = ctx;
  const file = await pickFile('application/json,.json');
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { toast('That file is too large to be a backup', { kind: 'error' }); return; }
  const text = await file.text();
  const parsed = parseBackup(text);
  if (!parsed.ok) { toast(parsed.error, { kind: 'error', timeout: 6000 }); return; }
  const r = parsed.report;
  let mode = 'merge';
  const body = h('div', { class: 'stack' },
    h('p', null, `Backup from ${parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleString() : 'unknown date'}:`),
    h('ul', { class: 'plain-list' },
      h('li', null, `${r.sessions} workout records${r.sessionsInvalid ? ` (${r.sessionsInvalid} invalid skipped)` : ''}`),
      h('li', null, `${r.cardio} cardio entries${r.cardioInvalid ? ` (${r.cardioInvalid} invalid skipped)` : ''}`),
      h('li', null, `${r.habitDays} habit days · ${r.customExercises} custom exercises`)),
    field('Import mode', segmented([{ value: 'merge', label: 'Merge (safe)' }, { value: 'replace', label: 'Replace all' }], mode, (v) => { mode = v; hint.textContent = hints[v]; }, { ariaLabel: 'Import mode' })),
  );
  const hints = {
    merge: 'Adds records you don\'t have. Where a day already has a workout, your current record is kept.',
    replace: 'Replaces everything on this device with the backup. Your current data is saved as a restore point first.',
  };
  const hint = h('p', { class: 'muted small' }, hints.merge);
  body.append(hint);
  openModal({
    title: 'Import backup',
    body,
    actions: [{ label: 'Cancel' }, {
      label: 'Import', kind: 'primary',
      onClick: async () => {
        if (mode === 'replace') {
          const ok = await confirmDialog({ title: 'Replace all data?', message: 'Current data will be replaced by the backup. A restore point is created first.', confirmLabel: 'Replace', danger: true });
          if (!ok) return false;
          store.saveSnapshot('Before importing backup (replace)');
          if (store.writeAll(parsed.data)) toast(`Imported ${r.sessions} workouts (replaced existing data)`, { kind: 'success', timeout: 4000 });
        } else {
          store.saveSnapshot('Before importing backup (merge)');
          const { data, summary } = mergeData(store.snapshotData(), parsed.data);
          if (store.writeAll(data)) {
            toast(`Merged: ${summary.sessionsAdded} workouts added, ${summary.sessionsSkipped} kept as-is, ${summary.cardioAdded} cardio added`, { kind: 'success', timeout: 5000 });
          }
        }
        return true;
      },
    }],
  });
}
