// Dependency-free responsive SVG charts with hover/focus tooltips.
// Single-series charts only (the title names the series; no legend box).

import { h, svg } from '../lib/dom.js';

function niceStep(range, count, integer = false) {
  const raw = Math.max(integer ? 1 : 0, range / Math.max(1, count));
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  const step = n >= 5 ? 10 : n >= 2 ? 5 : n >= 1 ? 2 : 1;
  return step * mag;
}

function niceDomain(min, max, count = 4, zero = false, integer = false) {
  if (zero) min = Math.min(0, min);
  if (min === max) { const pad = Math.abs(min) * 0.1 || 1; min -= pad; max += pad; if (zero) min = Math.max(0, min); }
  const step = niceStep(max - min, count, integer);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo, hi, ticks };
}

const fmtTick = (v) => (Math.abs(v) >= 10000 ? `${Math.round(v / 1000)}K` : Math.round(v * 10) / 10).toLocaleString();

function chartShell(ariaLabel, draw) {
  const root = h('div', { class: 'chart', role: 'img', 'aria-label': ariaLabel });
  const tip = h('div', { class: 'chart-tip', hidden: true });
  root.appendChild(tip);
  let lastW = 0;
  const redraw = () => {
    const w = Math.floor(root.clientWidth);
    if (w < 120 || w === lastW) return; // not laid out yet (or collapsed): wait for a real width
    lastW = w;
    root.querySelector('svg')?.remove();
    draw(root, tip, w);
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(redraw).observe(root);
  requestAnimationFrame(redraw);
  return root;
}

function showTip(root, tip, x, y, value, label) {
  tip.replaceChildren(h('strong', null, value), h('span', null, label));
  tip.hidden = false;
  const rw = root.clientWidth;
  const tw = tip.offsetWidth;
  tip.style.left = `${Math.max(0, Math.min(rw - tw, x - tw / 2))}px`;
  tip.style.top = `${Math.max(0, y - tip.offsetHeight - 12)}px`;
}

// points: [{ label: 'Nov 3', value: 25, display: '25 lb × 10', sub: 'Push · Day 8' }]
export function lineChart({ points, height = 200, ariaLabel = 'Line chart', zero = false }) {
  return chartShell(ariaLabel, (root, tip, W) => {
    const H = height;
    const m = { l: 40, r: 14, t: 14, b: 26 };
    const iw = W - m.l - m.r; const ih = H - m.t - m.b;
    const vals = points.map((p) => p.value);
    const { lo, hi, ticks } = niceDomain(Math.min(...vals), Math.max(...vals), 4, zero);
    const x = (i) => m.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
    const s = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', tabindex: '0', 'aria-label': `${ariaLabel}. Use arrow keys to read values.` });
    for (const t of ticks) {
      s.appendChild(svg('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'grid' }));
      s.appendChild(svg('text', { x: m.l - 8, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, fmtTick(t)));
    }
    // x labels: first, last, and a middle one when there's room
    const idx = new Set([0, points.length - 1]);
    if (points.length > 4 && iw > 260) idx.add(Math.floor((points.length - 1) / 2));
    for (const i of idx) {
      const anchor = points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle';
      s.appendChild(svg('text', { x: x(i), y: H - 6, class: 'tick', 'text-anchor': anchor }, points[i].label));
    }
    if (points.length > 1) {
      const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
      const area = `${d}L${x(points.length - 1).toFixed(1)},${m.t + ih}L${x(0).toFixed(1)},${m.t + ih}Z`;
      s.appendChild(svg('path', { d: area, class: 'series-area' }));
      s.appendChild(svg('path', { d, class: 'series-line' }));
    }
    const dots = points.map((p, i) => {
      const c = svg('circle', { cx: x(i), cy: y(p.value), r: points.length > 30 ? 3 : 4, class: 'series-dot' });
      s.appendChild(c);
      return c;
    });
    const cross = svg('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, class: 'crosshair', visibility: 'hidden' });
    s.appendChild(cross);
    const overlay = svg('rect', { x: m.l - 10, y: 0, width: iw + 20, height: H, fill: 'transparent' });
    s.appendChild(overlay);
    let active = -1;
    const activate = (i) => {
      if (i < 0 || i >= points.length) return;
      if (active >= 0) dots[active].classList.remove('active');
      active = i;
      dots[i].classList.add('active');
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      const p = points[i];
      showTip(root, tip, x(i), y(p.value), p.display ?? fmtTick(p.value), [p.label, p.sub].filter(Boolean).join(' · '));
    };
    const clear = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); if (active >= 0) dots[active].classList.remove('active'); active = -1; };
    const nearest = (evt) => {
      const r = s.getBoundingClientRect();
      const px = evt.clientX - r.left;
      let best = 0; let bd = Infinity;
      points.forEach((_, i) => { const dd = Math.abs(x(i) - px); if (dd < bd) { bd = dd; best = i; } });
      return best;
    };
    s.addEventListener('pointermove', (e) => activate(nearest(e)));
    s.addEventListener('pointerdown', (e) => activate(nearest(e)));
    s.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') clear(); });
    s.addEventListener('blur', clear);
    s.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { activate(Math.min(points.length - 1, active + 1)); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { activate(Math.max(0, active < 0 ? points.length - 1 : active - 1)); e.preventDefault(); }
      if (e.key === 'Escape') clear();
    });
    s.addEventListener('focus', () => activate(points.length - 1));
    root.insertBefore(s, tip);
  });
}

// bars: [{ label: 'W1', value: 1200, display: '1,200 lb', sub: 'Week 1' }]
export function barChart({ bars, height = 180, ariaLabel = 'Bar chart', integer = false }) {
  return chartShell(ariaLabel, (root, tip, W) => {
    const H = height;
    const m = { l: 40, r: 8, t: 12, b: 24 };
    const iw = W - m.l - m.r; const ih = H - m.t - m.b;
    const max = Math.max(0, ...bars.map((b) => b.value));
    const { hi, ticks } = niceDomain(0, max || 1, 4, true, integer);
    const band = iw / bars.length;
    const bw = Math.min(24, Math.max(4, band - 4));
    const y = (v) => m.t + ih - (v / (hi || 1)) * ih;
    const s = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart-svg' });
    for (const t of ticks) {
      s.appendChild(svg('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: t === 0 ? 'baseline' : 'grid' }));
      s.appendChild(svg('text', { x: m.l - 8, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }, fmtTick(t)));
    }
    const every = Math.ceil(bars.length / Math.max(1, Math.floor(iw / 34)));
    bars.forEach((b, i) => {
      const cx = m.l + band * i + band / 2;
      if (b.value > 0) {
        const top = y(b.value); const bh = m.t + ih - top; const r = Math.min(4, bh, bw / 2);
        const x0 = cx - bw / 2; const x1 = cx + bw / 2; const base = m.t + ih;
        const d = `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x1 - r}Q${x1},${top} ${x1},${top + r}V${base}Z`;
        s.appendChild(svg('path', { d, class: `bar ${b.current ? 'bar-current' : ''}` }));
      }
      if (i % every === 0) s.appendChild(svg('text', { x: cx, y: H - 6, class: 'tick', 'text-anchor': 'middle' }, b.label));
      const hit = svg('rect', { x: m.l + band * i, y: m.t, width: band, height: ih, fill: 'transparent', tabindex: '0', class: 'bar-hit', 'aria-label': `${b.sub || b.label}: ${b.display ?? b.value}` });
      const on = () => { hit.classList.add('hover'); showTip(root, tip, cx, b.value > 0 ? y(b.value) : m.t + ih, b.display ?? fmtTick(b.value), b.sub || b.label); };
      const off = () => { hit.classList.remove('hover'); tip.hidden = true; };
      hit.addEventListener('pointerenter', on);
      hit.addEventListener('pointerdown', on);
      hit.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
      hit.addEventListener('focus', on);
      hit.addEventListener('blur', off);
      s.appendChild(hit);
    });
    root.insertBefore(s, tip);
  });
}

// Tiny inline sparkline, no interaction (values are shown beside it).
export function sparkline(values, { width = 72, height = 22 } = {}) {
  if (values.length < 2) return null;
  const min = Math.min(...values); const max = Math.max(...values);
  const x = (i) => 2 + (i / (values.length - 1)) * (width - 4);
  const y = (v) => height - 3 - ((v - min) / (max - min || 1)) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return svg('svg', { width, height, viewBox: `0 0 ${width} ${height}`, class: 'spark', 'aria-hidden': 'true' },
    svg('path', { d, class: 'series-line' }),
    svg('circle', { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 2.5, class: 'series-dot' }));
}
