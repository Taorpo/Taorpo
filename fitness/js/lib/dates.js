// Date helpers. All app dates are local calendar dates stored as 'YYYY-MM-DD'.
// Arithmetic is done in UTC on those calendar values so DST never shifts a day.

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(s) {
  if (typeof s !== 'string' || !ISO_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toUTC(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(iso, n) {
  return fromUTC(toUTC(iso) + n * 86400000);
}

export function diffDays(a, b) {
  // b - a in whole days
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekday(iso, long = false) {
  const idx = new Date(toUTC(iso)).getUTCDay();
  return long ? WEEKDAYS_LONG[idx] : WEEKDAYS[idx];
}

export function formatDate(iso, { weekday: wd = false, year = false } = {}) {
  if (!isISODate(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  let s = `${MONTHS[m - 1]} ${d}`;
  if (year) s += `, ${y}`;
  if (wd) s = `${weekday(iso)}, ${s}`;
  return s;
}

export function formatShort(iso) {
  if (!isISODate(iso)) return '';
  const [, m, d] = iso.split('-').map(Number);
  return `${m}/${d}`;
}

export function relativeLabel(iso, today = todayISO()) {
  const n = diffDays(today, iso);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return formatDate(iso, { weekday: true });
}
