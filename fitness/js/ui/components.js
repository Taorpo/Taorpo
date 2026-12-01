// Shared UI components: toasts, modal sheets, confirm dialogs, form controls.

import { h, icon } from '../lib/dom.js';

// ---------- toasts
let toastHost;
export function toast(message, { kind = 'info', timeout = 2600, action } = {}) {
  if (!toastHost) {
    toastHost = h('div', { class: 'toast-host', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(toastHost);
  }
  const el = h('div', { class: `toast toast-${kind}` },
    kind === 'success' ? icon('check', 18) : kind === 'error' ? icon('info', 18) : null,
    h('span', null, message),
    action ? h('button', { class: 'toast-action', onclick: () => { action.onClick(); dismiss(); } }, action.label) : null,
  );
  const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 200); };
  toastHost.appendChild(el);
  setTimeout(dismiss, action ? Math.max(timeout, 5000) : timeout);
  return dismiss;
}

// ---------- modal sheet (uses <dialog> for focus trapping and Esc handling)
export function openModal({ title, body, actions = [], size = '', onClose } = {}) {
  const dlg = h('dialog', { class: `modal ${size}`, 'aria-label': title });
  const close = (result) => {
    if (!dlg.open) return;
    dlg.close();
    dlg.remove();
    onClose?.(result);
  };
  const footer = actions.length
    ? h('div', { class: 'modal-actions' }, actions.map((a) => h('button', {
      class: `btn ${a.kind ? `btn-${a.kind}` : 'btn-secondary'}`,
      type: 'button',
      onclick: async () => {
        if (a.onClick) {
          const r = await a.onClick();
          if (r === false) return; // keep open
        }
        close(a.value);
      },
    }, a.label)))
    : null;
  dlg.append(
    h('div', { class: 'modal-head' },
      h('h2', { class: 'modal-title' }, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => close() }, icon('x'))),
    h('div', { class: 'modal-body' }, body),
    ...(footer ? [footer] : []),
  );
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.appendChild(dlg);
  dlg.showModal();
  return { close, el: dlg };
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false, requireText }) {
  return new Promise((resolve) => {
    let input;
    const body = h('div', { class: 'stack' },
      h('p', { class: 'muted' }, message),
      requireText ? h('label', { class: 'field' },
        h('span', { class: 'field-label' }, `Type ${requireText} to confirm`),
        input = h('input', { class: 'input', autocomplete: 'off', autocapitalize: 'characters' })) : null);
    openModal({
      title,
      body,
      size: 'modal-sm',
      onClose: (v) => resolve(v === true),
      actions: [
        { label: 'Cancel', value: false },
        {
          label: confirmLabel, kind: danger ? 'danger' : 'primary', value: true,
          onClick: () => {
            if (requireText && input.value.trim().toUpperCase() !== requireText) { input.focus(); input.classList.add('invalid'); return false; }
            return true;
          },
        },
      ],
    });
  });
}

// ---------- form controls
export function field(label, control, hint) {
  return h('label', { class: 'field' },
    h('span', { class: 'field-label' }, label),
    control,
    hint ? h('span', { class: 'field-hint' }, hint) : null);
}

export function segmented(options, value, onChange, { ariaLabel = '', small = false } = {}) {
  const wrap = h('div', { class: `segmented ${small ? 'segmented-sm' : ''}`, role: 'radiogroup', 'aria-label': ariaLabel });
  for (const o of options) {
    const btn = h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(o.value === value),
      class: o.value === value ? 'active' : '',
      onclick: () => {
        for (const b of wrap.children) { b.classList.remove('active'); b.setAttribute('aria-checked', 'false'); }
        btn.classList.add('active'); btn.setAttribute('aria-checked', 'true');
        onChange(o.value);
      },
    }, o.label);
    wrap.appendChild(btn);
  }
  return wrap;
}

export function toggle(checked, onChange, label) {
  const input = h('input', { type: 'checkbox', class: 'switch-input', checked, onchange: () => onChange(input.checked) });
  return h('label', { class: 'switch' }, input, h('span', { class: 'switch-track', 'aria-hidden': 'true' }), label ? h('span', { class: 'switch-label' }, label) : null);
}

export function select(options, value, onChange, attrs = {}) {
  const el = h('select', { class: 'input', ...attrs, onchange: () => onChange(el.value) },
    options.map((o) => (o.group
      ? h('optgroup', { label: o.group }, o.options.map((x) => h('option', { value: x.value, selected: x.value === value }, x.label)))
      : h('option', { value: o.value, selected: o.value === value }, o.label))));
  return el;
}

export function emptyState(iconName, title, text, action) {
  return h('div', { class: 'empty' },
    h('div', { class: 'empty-icon' }, icon(iconName, 24)),
    h('div', { class: 'empty-title' }, title),
    text ? h('p', { class: 'empty-text' }, text) : null,
    action || null);
}

export function progressBar(pct, label) {
  const p = Math.max(0, Math.min(1, pct || 0));
  return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(p * 100)), 'aria-label': label || 'Progress' },
    h('div', { class: 'progress-fill', style: { width: `${p * 100}%` } }));
}

export function statTile(label, value, sub) {
  return h('div', { class: 'stat' },
    h('div', { class: 'stat-label' }, label),
    h('div', { class: 'stat-value' }, value),
    sub ? h('div', { class: 'stat-sub' }, sub) : null);
}

export function pageHeader(title, subtitle, actions) {
  return h('header', { class: 'page-head' },
    h('div', null,
      h('h1', { class: 'page-title' }, title),
      subtitle ? h('p', { class: 'page-sub' }, subtitle) : null),
    actions ? h('div', { class: 'page-actions' }, actions) : null);
}

export function card(...children) {
  return h('section', { class: 'card' }, ...children);
}

export function cardHead(title, right) {
  return h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, title), right || null);
}

// Offers a generated file to the user. Resolves true only when it was actually saved.
// - Standalone page: normal browser download.
// - Hosted in a viewer frame that blocks downloads: uses the viewer's `downloads`
//   capability when granted, otherwise shows the text so it can be copied.
export async function downloadFile(filename, content, mime) {
  const hosted = typeof window !== 'undefined' && window.claude && typeof window.claude.use === 'function';
  if (hosted) {
    let dl = null;
    try { dl = await window.claude.use('downloads'); } catch { dl = null; }
    if (dl) {
      try { await dl.save({ filename, data: content }); return true; } catch (e) {
        if (e?.code === 'declined') return false;
        if (e?.code === 'host_unavailable') { toast('This app can\'t save files. Open the page in a browser to export.', { kind: 'error', timeout: 6000 }); return false; }
        // anything else: fall through to the copy view
      }
    }
    showCopyExport(filename, content);
    return false;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function showCopyExport(filename, content) {
  const area = h('textarea', { class: 'input export-area', readonly: true, rows: 8, 'aria-label': filename }, content);
  openModal({
    title: 'Copy your export',
    body: h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, `Saving files isn't available here. Copy this text and paste it into a file named ${filename} on your device.`),
      area),
    actions: [{ label: 'Close' }, {
      label: 'Copy to clipboard', kind: 'primary',
      onClick: async () => {
        try { await navigator.clipboard.writeText(content); toast('Copied', { kind: 'success' }); return true; } catch {
          area.focus(); area.select(); toast('Press Ctrl/⌘+C to copy the selected text'); return false;
        }
      },
    }],
  });
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', () => { resolve(input.files?.[0] || null); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}
