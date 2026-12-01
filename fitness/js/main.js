// App bootstrap: store, router, shell layout (sidebar on desktop, tab bar on mobile).

import { createStore, NS } from './store.js';
import { h, icon } from './lib/dom.js';
import { todayISO } from './lib/dates.js';
import { programInfo } from './model/program.js';
import { PROGRAM_LENGTH } from './data/program.js';
import { toast } from './ui/components.js';
import { restoreTimer } from './ui/timer.js';

import * as overview from './views/overview.js';
import * as workout from './views/workout.js';
import * as calendar from './views/calendar.js';
import * as analytics from './views/analytics.js';
import * as library from './views/library.js';
import * as habits from './views/habits.js';
import * as settings from './views/settings.js';

const NAV = [
  { key: 'overview', label: 'Overview', short: 'Home', icon: 'home', view: overview },
  { key: 'workout', label: 'Workout', short: 'Workout', icon: 'dumbbell', view: workout },
  { key: 'calendar', label: 'Calendar', short: 'Calendar', icon: 'calendar', view: calendar },
  { key: 'analytics', label: 'Analytics', short: 'Stats', icon: 'chart', view: analytics },
  { key: 'library', label: 'Exercise library', short: 'Library', icon: 'book', view: library },
  { key: 'habits', label: 'Habits & cardio', short: 'Habits', icon: 'habits', view: habits },
  { key: 'settings', label: 'Settings', short: 'Settings', icon: 'settings', view: settings },
];

let storageAvailable = true;
let backend;
try {
  backend = window.localStorage;
  const probe = `${NS}probe`;
  backend.setItem(probe, '1'); backend.removeItem(probe);
} catch {
  storageAvailable = false;
  backend = undefined; // falls back to in-memory store; warning shown below
}

const store = createStore(backend, { onError: (e) => toast(e.message || String(e), { kind: 'error', timeout: 6000 }) });

const leaveHandlers = new Set();
let current = null;

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { route: parts[0] || 'overview', params: parts.slice(1), query };
}

export function navigate(hash, { replace = false } = {}) {
  const target = hash.startsWith('#') ? hash : `#/${hash}`;
  if (replace) {
    try { history.replaceState(null, '', target); } catch { location.hash = target; return; }
  } else if (location.hash !== target) { location.hash = target; return; }
  render();
}

function applyTheme() {
  const { theme } = store.getSettings();
  const root = document.documentElement;
  // 'system' leaves the attribute to whoever hosts the page (or to the OS preference).
  if (theme === 'system') {
    if (root.dataset.fccTheme) { delete root.dataset.theme; delete root.dataset.fccTheme; }
  } else { root.dataset.theme = theme; root.dataset.fccTheme = '1'; }
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d0e10' : '#f4f5f6');
}

function runLeave() {
  for (const fn of leaveHandlers) { try { fn(); } catch (e) { console.error(e); } }
  leaveHandlers.clear();
}

function dayChip() {
  const s = store.getSettings();
  if (!s.startDate) return null;
  const info = programInfo(s.startDate, todayISO());
  let text;
  if (info.before) text = `Starts in ${1 - info.day}d`;
  else if (info.after) text = 'Complete';
  else text = `Day ${info.day}/${PROGRAM_LENGTH}`;
  return h('a', { class: 'day-chip', href: '#/calendar' }, text);
}

function shell(activeKey, content) {
  const side = h('nav', { class: 'sidebar', 'aria-label': 'Main' },
    h('a', { class: 'brand', href: '#/' },
      h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '75'),
      h('span', { class: 'brand-text' }, h('strong', null, 'Command Center'), h('small', null, '75-day training'))),
    h('ul', { class: 'side-list' }, NAV.map((n) => h('li', null,
      h('a', { href: `#/${n.key}`, class: `side-link ${n.key === activeKey ? 'active' : ''}`, 'aria-current': n.key === activeKey ? 'page' : null },
        icon(n.icon, 20), h('span', null, n.label))))),
    h('div', { class: 'side-foot' }, dayChip()));

  const top = h('header', { class: 'topbar' },
    h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '75'), h('strong', { class: 'topbar-title' }, NAV.find((n) => n.key === activeKey)?.label || 'Command Center')),
    h('div', { class: 'topbar-right' }, dayChip(),
      h('a', { class: `icon-btn ${activeKey === 'settings' ? 'active' : ''}`, href: '#/settings', 'aria-label': 'Settings' }, icon('settings', 20))));

  const tabs = h('nav', { class: 'tabbar', 'aria-label': 'Main' },
    NAV.filter((n) => n.key !== 'settings').map((n) => h('a', {
      href: `#/${n.key}`, class: `tab ${n.key === activeKey ? 'active' : ''}`, 'aria-current': n.key === activeKey ? 'page' : null,
    }, icon(n.icon, 22), h('span', null, n.short))));

  const banner = storageAvailable ? null : h('div', { class: 'banner banner-error' }, icon('info', 18),
    h('span', null, 'Browser storage is unavailable (private mode or blocked site data). Changes will be lost when you close this tab — export a backup from Settings.'));

  return h('div', { class: 'app' }, side, h('div', { class: 'main' }, top, banner, h('main', { class: 'content', id: 'content', tabindex: '-1' }, content)), tabs);
}

function render() {
  runLeave();
  const { route, params, query } = parseHash();
  const nav = NAV.find((n) => n.key === route) || NAV[0];
  const ctx = {
    store,
    params,
    query,
    today: todayISO(),
    navigate,
    rerender: render,
    onLeave: (fn) => leaveHandlers.add(fn),
  };
  let content;
  try {
    content = nav.view.render(ctx);
  } catch (e) {
    console.error(e);
    content = h('div', { class: 'card' }, h('h2', null, 'Something went wrong'), h('p', { class: 'muted' }, String(e.message || e)));
  }
  const app = document.getElementById('app');
  const sameRoute = current === nav.key;
  const scroll = window.scrollY;
  app.replaceChildren(shell(nav.key, content));
  if (!sameRoute) { window.scrollTo(0, 0); document.getElementById('content')?.focus({ preventScroll: true }); } else window.scrollTo(0, scroll);
  current = nav.key;
  document.title = `${nav.label} · 75-Day Command Center`;
}

store.subscribe((what) => {
  if (what === 'settings') applyTheme();
  if (what === 'reload') { applyTheme(); render(); }
});

// Another tab changed our data: reload from storage and re-render.
window.addEventListener('storage', (e) => {
  if (e.key && e.key.startsWith(NS)) { store.reload(); }
});
window.addEventListener('hashchange', render);
window.addEventListener('pagehide', runLeave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { for (const fn of leaveHandlers) try { fn({ keep: true }); } catch { /* ignore */ } } });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

applyTheme();
render();
restoreTimer();

try {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.claude) {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ });
  }
} catch { /* sandboxed frames refuse service workers; offline support is optional */ }
