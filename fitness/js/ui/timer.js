// Optional rest timer. Based on an end timestamp so it stays correct across
// re-renders, tab switches and screen locks. Never blocks logging.

import { h, icon } from '../lib/dom.js';
import { fmtClock } from '../lib/format.js';

const KEY = 'fcc.ui.restTimer';
let bar; let tick; let endAt = 0; let total = 0;

function persist() {
  try { if (endAt) localStorage.setItem(KEY, JSON.stringify({ endAt, total })); else localStorage.removeItem(KEY); } catch { /* optional */ }
}

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.25);
    setTimeout(() => ctx.close(), 400);
  } catch { /* ignore */ }
}

function ensureBar() {
  if (bar) return bar;
  bar = h('div', { class: 'rest-timer', hidden: true, role: 'timer', 'aria-live': 'off' },
    h('div', { class: 'rest-fill' }),
    h('span', { class: 'rest-icon' }, icon('timer', 18)),
    h('span', { class: 'rest-label' }, 'Rest'),
    h('span', { class: 'rest-time' }, '0:00'),
    h('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Subtract 15 seconds', onclick: () => adjust(-15) }, '−15'),
    h('button', { class: 'rest-btn', type: 'button', 'aria-label': 'Add 15 seconds', onclick: () => adjust(15) }, '+15'),
    h('button', { class: 'rest-btn rest-close', type: 'button', 'aria-label': 'Stop rest timer', onclick: stop }, icon('x', 18)),
  );
  document.body.appendChild(bar);
  return bar;
}

function render() {
  const left = (endAt - Date.now()) / 1000;
  const b = ensureBar();
  if (left <= 0) {
    b.querySelector('.rest-time').textContent = 'Go';
    b.querySelector('.rest-label').textContent = 'Rest done';
    b.classList.add('done');
    b.querySelector('.rest-fill').style.transform = 'scaleX(0)';
    clearInterval(tick);
    if (endAt) {
      try { navigator.vibrate?.([120, 80, 120]); } catch { /* ignore */ }
      beep();
      endAt = 0; persist();
      setTimeout(() => { if (!endAt) b.hidden = true; document.body.classList.remove('timer-on'); }, 4000);
    }
    return;
  }
  b.classList.remove('done');
  b.querySelector('.rest-label').textContent = 'Rest';
  b.querySelector('.rest-time').textContent = fmtClock(Math.ceil(left));
  b.querySelector('.rest-fill').style.transform = `scaleX(${Math.max(0, Math.min(1, left / total))})`;
}

export function startRest(seconds) {
  endAt = Date.now() + seconds * 1000; total = seconds;
  persist();
  const b = ensureBar();
  b.hidden = false;
  document.body.classList.add('timer-on');
  clearInterval(tick);
  tick = setInterval(render, 250);
  render();
}

function adjust(delta) {
  if (!endAt) return;
  endAt = Math.max(Date.now() + 1000, endAt + delta * 1000);
  total = Math.max(total, (endAt - Date.now()) / 1000);
  persist(); render();
}

export function stop() {
  endAt = 0; persist();
  clearInterval(tick);
  if (bar) bar.hidden = true;
  document.body.classList.remove('timer-on');
}

export function restoreTimer() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.endAt > Date.now()) {
      endAt = saved.endAt; total = saved.total || 90;
      ensureBar().hidden = false;
      document.body.classList.add('timer-on');
      tick = setInterval(render, 250);
      render();
    } else localStorage.removeItem(KEY);
  } catch { /* optional */ }
}
