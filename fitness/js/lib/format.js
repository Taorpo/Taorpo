// Number and unit formatting.

export const LB_PER_KG = 2.20462;

export function convertWeight(value, from, to) {
  if (value == null || !Number.isFinite(value)) return null;
  if (!from || from === to) return value;
  if (from === 'kg' && to === 'lb') return value * LB_PER_KG;
  if (from === 'lb' && to === 'kg') return value / LB_PER_KG;
  return value;
}

export function roundWeight(v) {
  if (v == null || !Number.isFinite(v)) return null;
  return Math.round(v * 10) / 10;
}

export function fmtNum(v, { decimals = 1 } = {}) {
  if (v == null || !Number.isFinite(v)) return '—';
  const r = Math.round(v * 10 ** decimals) / 10 ** decimals;
  return r.toLocaleString(undefined, { maximumFractionDigits: decimals });
}

export function fmtCompact(v) {
  if (v == null || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${fmtNum(v / 1e6)}M`;
  if (abs >= 10000) return `${fmtNum(v / 1000)}K`;
  return Math.round(v).toLocaleString();
}

export function fmtWeight(v, unit) {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${fmtNum(v)} ${unit}`;
}

export function fmtSet(set, unit, weighted = true) {
  const reps = set.reps == null ? '—' : set.reps;
  if (!weighted || set.weight == null) return `${reps} reps`;
  return `${fmtNum(set.weight)} ${unit} × ${reps}`;
}

export function fmtDuration(min) {
  if (min == null || !Number.isFinite(min)) return '—';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}m` : `${m} min`;
}

export function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function plural(n, word, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

export function uid(prefix = '') {
  const rnd = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Math.random().toString(36).slice(2, 14);
  return prefix + rnd;
}
