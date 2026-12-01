// Offline support: stale-while-revalidate for the app's own files.
// User data lives in localStorage and is never touched by the service worker.
const CACHE = 'fcc-shell-v2';
const SHELL = [
  './', './index.html', './css/app.css', './manifest.webmanifest', './icons/icon.svg',
  './js/main.js', './js/store.js',
  './js/data/program.js', './js/data/illustrations.js', './js/lib/rig.js', './js/lib/dates.js', './js/lib/dom.js', './js/lib/format.js',
  './js/model/analytics.js', './js/model/backup.js', './js/model/program.js', './js/model/schema.js', './js/model/sessions.js',
  './js/ui/cardioForm.js', './js/ui/charts.js', './js/ui/components.js', './js/ui/exercisePanel.js', './js/ui/illustration.js', './js/ui/picker.js', './js/ui/timer.js',
  './js/views/analytics.js', './js/views/calendar.js', './js/views/habits.js', './js/views/library.js', './js/views/overview.js', './js/views/settings.js', './js/views/workout.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);
    return cached || network;
  }));
});
