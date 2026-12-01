// Renders the two-frame (start / finish) exercise illustrations as inline SVG.
// Drawing only; geometry lives in lib/rig.js and the per-exercise scenes in data/illustrations.js.
//
// The figure is built from smooth tapered shapes (limbs, torso, head) joined into one silhouette,
// then dressed (shirt, shorts, shoes). Every colour comes from CSS variables so it follows the theme.

import { h, svg } from '../lib/dom.js';
import { solveSide, solveFront, LEN, FRONT, add } from '../lib/rig.js';
import { SCENES } from '../data/illustrations.js';

const MUSCLE_LABEL = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Core', rear: 'Rear delts',
};

export const hasIllustration = (id) => !!SCENES[id];

const D = Math.PI / 180;
const dirv = (a) => [Math.cos(a * D), Math.sin(a * D)];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const n1 = (n) => (Math.round(n * 10) / 10);
const flat = (list) => (list || []).flat(Infinity).filter(Boolean);

// ---------------------------------------------------------------- shape helpers
function ring(pts) {
  const n = pts.length;
  let d = `M${n1(pts[0][0])},${n1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]; const p1 = pts[i]; const p2 = pts[(i + 1) % n]; const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${n1(c1[0])},${n1(c1[1])} ${n1(c2[0])},${n1(c2[1])} ${n1(p2[0])},${n1(p2[1])}`;
  }
  return `${d}Z`;
}

function widthAt(st, t) {
  if (t <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) {
    if (t <= st[i][0]) { const [t0, w0] = st[i - 1]; const [t1, w1] = st[i]; return w0 + ((w1 - w0) * (t - t0)) / (t1 - t0 || 1); }
  }
  return st[st.length - 1][1];
}

// A tapered, round-ended segment from a to b. st = [[t, halfWidth], ...] along the segment.
function taper(a, b, st, { t0 = 0, t1 = 1, grow = 0, capA = true, capB = true, off = 0 } = {}) {
  const A0 = lerp(a, b, t0); const B0 = lerp(a, b, t1);
  const dx = B0[0] - A0[0]; const dy = B0[1] - A0[1]; const L = Math.hypot(dx, dy) || 1;
  const u = [dx / L, dy / L]; const nv = [-u[1], u[0]];
  const A = [A0[0] + nv[0] * off, A0[1] + nv[1] * off]; const B = [B0[0] + nv[0] * off, B0[1] + nv[1] * off];
  const N = 6; const left = []; const right = [];
  let w0 = 0; let w1 = 0;
  for (let i = 0; i <= N; i++) {
    const tt = t0 + ((t1 - t0) * i) / N; const w = Math.max(0.5, widthAt(st, tt) + grow);
    const c = lerp(A, B, i / N);
    left.push([c[0] + nv[0] * w, c[1] + nv[1] * w]); right.push([c[0] - nv[0] * w, c[1] - nv[1] * w]);
    if (i === 0) w0 = w; if (i === N) w1 = w;
  }
  const endCap = capB ? [40, 90, 140].map((t) => [B[0] + (nv[0] * Math.cos(t * D) + u[0] * Math.sin(t * D)) * w1, B[1] + (nv[1] * Math.cos(t * D) + u[1] * Math.sin(t * D)) * w1]) : [];
  const startCap = capA ? [40, 90, 140].map((t) => [A[0] + (-nv[0] * Math.cos(t * D) - u[0] * Math.sin(t * D)) * w0, A[1] + (-nv[1] * Math.cos(t * D) - u[1] * Math.sin(t * D)) * w0]) : [];
  return ring([...left, ...endCap, ...right.reverse(), ...startCap]);
}

// Torso silhouette: asymmetric front/back widths along the hip->shoulder axis.
const TORSO = [[0, 11, 13], [0.14, 12.5, 14.5], [0.36, 11, 11], [0.62, 15.5, 12], [0.88, 14, 13.5], [1, 9, 10]];
function torsoShape(H, S, torso, { t0 = 0, t1 = 1, grow = 0, capA = true, capB = true } = {}) {
  const A = lerp(H, S, t0); const B = lerp(H, S, t1);
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const nf = dirv(torso + 90);
  const sample = (t) => {
    let f = TORSO[TORSO.length - 1][1]; let b = TORSO[TORSO.length - 1][2];
    for (let i = 1; i < TORSO.length; i++) {
      if (t <= TORSO[i][0]) { const k = (t - TORSO[i - 1][0]) / (TORSO[i][0] - TORSO[i - 1][0] || 1); f = TORSO[i - 1][1] + (TORSO[i][1] - TORSO[i - 1][1]) * k; b = TORSO[i - 1][2] + (TORSO[i][2] - TORSO[i - 1][2]) * k; break; }
    }
    return [f + grow, b + grow];
  };
  const N = 7; const front = []; const back = [];
  for (let i = 0; i <= N; i++) {
    const tt = t0 + ((t1 - t0) * i) / N; const [f, b] = sample(tt); const c = lerp(A, B, i / N);
    front.push([c[0] + nf[0] * f, c[1] + nf[1] * f]); back.push([c[0] - nf[0] * b, c[1] - nf[1] * b]);
  }
  const [fB, bB] = sample(t1); const [fA, bA] = sample(t0);
  const hw = (fB + bB) / 2; const hwA = (fA + bA) / 2;
  const endCap = capB ? [45, 90, 135].map((t) => [B[0] + nf[0] * (fB - hw) * 0 + (nf[0] * Math.cos(t * D) + u[0] * Math.sin(t * D)) * hw - nf[0] * ((bB - fB) / 2), B[1] + (nf[1] * Math.cos(t * D) + u[1] * Math.sin(t * D)) * hw - nf[1] * ((bB - fB) / 2)]) : [];
  const startCap = capA ? [45, 90, 135].map((t) => [A[0] + (-nf[0] * Math.cos(t * D) - u[0] * Math.sin(t * D)) * hwA - nf[0] * ((bA - fA) / 2), A[1] + (-nf[1] * Math.cos(t * D) - u[1] * Math.sin(t * D)) * hwA - nf[1] * ((bA - fA) / 2)]) : [];
  return ring([...front, ...endCap, ...back.reverse(), ...startCap]);
}

const ST = {
  thigh: [[0, 12.5], [0.22, 12], [0.6, 9.8], [1, 8]],
  shin: [[0, 8], [0.3, 8.9], [0.7, 6.2], [1, 4.7]],
  ua: [[0, 8.4], [0.3, 8], [0.65, 6.6], [1, 5.4]],
  fa: [[0, 5.6], [0.3, 6.3], [0.75, 4.6], [1, 3.9]],
  neck: [[0, 5.4], [1, 4.6]],
  shoe: [[0, 5.6], [0.35, 6.5], [0.75, 5.1], [1, 3.7]],
};

const P = (d, cls, extra = {}) => svg('path', { d, class: cls, ...extra });

// A shape drawn with a background-coloured halo so overlapping body parts stay distinct.
function halo(g, d, ghost) {
  if (!ghost) g.appendChild(svg('path', { d, class: 'il-halo' }));
}

function fusiform(a, b, w, t0, t1, off = 0) {
  return taper(a, b, [[0, 0.6], [0.25, w * 0.85], [0.55, w], [0.85, w * 0.7], [1, 0.6]], { t0, t1, off });
}

// ---------------------------------------------------------------- side figure
function drawSideFigure(p, j, muscles, { ghost = false, glow }) {
  const g = svg('g', { class: ghost ? 'il-ghost' : '' });
  const hl = (k) => muscles.includes(k);
  const far = (c) => (ghost ? 'il-skin' : c);
  const face = p.torso + 90 + (p.head ?? 0);
  const foot = p.foot ?? 0;

  const shoe = (A, f, isFar) => {
    const off = dirv(f + 90);
    const heel = add(add(A, f + 180, 8), f + 90, 2.4); const toe = add(A, f, 25); const toeO = [toe[0] + off[0] * 2.4, toe[1] + off[1] * 2.4];
    const d = taper(heel, toeO, ST.shoe);
    const sole = [add(heel, f + 90, 5.2), add(toeO, f + 90, 3.4)];
    halo(g, d, ghost);
    g.appendChild(P(d, ghost ? 'il-skin' : isFar ? 'il-shoe-far' : 'il-shoe'));
    if (!ghost) g.appendChild(svg('line', { x1: n1(sole[0][0]), y1: n1(sole[0][1]), x2: n1(sole[1][0]), y2: n1(sole[1][1]), class: 'il-sole' }));
  };

  const leg = (K, A, T, isFar, hipOver) => {
    const dTh = taper(j.H, K, ST.thigh); const dSh = taper(K, A, ST.shin);
    halo(g, dTh, ghost); halo(g, dSh, ghost);
    g.appendChild(P(dSh, isFar ? far('il-skin-far') : 'il-skin'));
    g.appendChild(P(dTh, isFar ? far('il-skin-far') : 'il-skin'));
    if (!ghost) g.appendChild(P(taper(j.H, K, ST.thigh, { t0: 0, t1: 0.56, grow: 1.5 }), isFar ? 'il-shorts-far' : 'il-shorts'));
    shoe(A, isFar && p.leg2 ? (p.foot2 ?? foot) : foot, isFar);
    if (!isFar && !ghost) {
      if (hl('quads') || hl('hamstrings')) g.appendChild(P(fusiform(j.H, K, 9.3, 0.1, 0.93), 'il-muscle', { filter: glow }));
      if (hl('calves')) g.appendChild(P(fusiform(K, A, 7.4, 0.12, 0.66), 'il-muscle', { filter: glow }));
    }
    return hipOver;
  };

  const arm = (E, W, isFar) => {
    const dUa = taper(j.S, E, ST.ua); const dFa = taper(E, W, ST.fa);
    halo(g, dUa, ghost); halo(g, dFa, ghost);
    g.appendChild(P(dFa, isFar ? far('il-skin-far') : 'il-skin'));
    g.appendChild(P(dUa, isFar ? far('il-skin-far') : 'il-skin'));
    if (!ghost) {
      g.appendChild(P(taper(j.S, E, ST.ua, { t0: 0, t1: 0.36, grow: 1.4 }), isFar ? 'il-shirt-far' : 'il-shirt'));
      g.appendChild(svg('circle', { cx: n1(j.S[0]), cy: n1(j.S[1]), r: 9.2, class: isFar ? 'il-shirt-far' : 'il-shirt' }));
    }
    g.appendChild(svg('circle', { cx: n1(W[0]), cy: n1(W[1]), r: 5.7, class: isFar ? far('il-skin-far') : 'il-skin' }));
    if (!isFar && !ghost && (hl('biceps') || hl('triceps'))) g.appendChild(P(fusiform(j.S, E, 6.6, 0.14, 0.92), 'il-muscle', { filter: glow }));
  };

  // far limbs
  leg(j.K2, j.A2, j.T2, true);
  arm(j.E2, j.W2, true);

  // torso
  const dT = torsoShape(j.H, j.S, p.torso);
  halo(g, dT, ghost);
  g.appendChild(P(dT, 'il-skin'));
  if (!ghost) {
    g.appendChild(P(torsoShape(j.H, j.S, p.torso, { t0: 0.13, t1: 1, grow: 0.9, capA: false }), 'il-shirt'));
    g.appendChild(P(torsoShape(j.H, j.S, p.torso, { t0: -0.04, t1: 0.2, grow: 1.1, capB: false }), 'il-shorts'));
  }
  // neck + head
  const dN = taper(j.S, j.C, ST.neck, { t1: 0.8 });
  halo(g, dN, ghost);
  g.appendChild(P(dN, 'il-skin'));
  const headR = LEN.headR;
  g.appendChild(svg('circle', { cx: n1(j.C[0]), cy: n1(j.C[1]), r: headR + 1.8, class: ghost ? 'il-ghost-none' : 'il-halo' }));
  g.appendChild(svg('circle', { cx: n1(j.C[0]), cy: n1(j.C[1]), r: headR, class: 'il-skin' }));
  if (!ghost) {
    // hair: the back and top of the head, with a soft hairline
    const pts = [];
    for (let a = -62; a >= -250; a -= 12) pts.push(add(j.C, face + a, headR + 0.6));
    pts.push(add(j.C, face - 250, headR * 0.45)); pts.push(add(j.C, face - 150, headR * 0.28)); pts.push(add(j.C, face - 80, headR * 0.5));
    g.appendChild(P(ring(pts), 'il-hair'));
    // nose, eye
    const nb = add(j.C, face - 10, headR - 0.5); const nt = add(j.C, face + 8, headR + 3.4); const nl = add(j.C, face + 26, headR - 0.4);
    g.appendChild(svg('polygon', { points: [nb, nt, nl].map((q) => `${n1(q[0])},${n1(q[1])}`).join(' '), class: 'il-skin' }));
    const eye = add(add(j.C, face, headR * 0.55), face - 90, 3.4);
    g.appendChild(svg('circle', { cx: n1(eye[0]), cy: n1(eye[1]), r: 1.35, class: 'il-eye' }));
  }
  // torso-side muscle patches (under the near limbs)
  if (!ghost) {
    const nf = dirv(p.torso + 90);
    if (hl('chest')) g.appendChild(P(fusiform(j.H, j.S, 8.6, 0.56, 0.94, 8), 'il-muscle', { filter: glow }));
    if (hl('back')) g.appendChild(P(fusiform(j.H, j.S, 9.2, 0.3, 0.9, -8.5), 'il-muscle', { filter: glow }));
    if (hl('core')) g.appendChild(P(fusiform(j.H, j.S, 7, 0.1, 0.52, 8), 'il-muscle', { filter: glow }));
    if (hl('glutes')) g.appendChild(svg('ellipse', { cx: n1(j.H[0] - nf[0] * 6), cy: n1(j.H[1] - nf[1] * 6), rx: 9.5, ry: 8.5, class: 'il-muscle', filter: glow, transform: `rotate(${n1(p.torso)} ${n1(j.H[0])} ${n1(j.H[1])})` }));
  }

  // near limbs
  leg(j.K, j.A, j.T, false);
  arm(j.E, j.W, false);
  if (!ghost) {
    if (hl('shoulders')) g.appendChild(svg('circle', { cx: n1(j.S[0]), cy: n1(j.S[1]), r: 8.2, class: 'il-muscle', filter: glow }));
    if (hl('rear')) { const q = add(j.S, p.torso - 90, 4); g.appendChild(svg('circle', { cx: n1(q[0]), cy: n1(q[1]), r: 7, class: 'il-muscle', filter: glow })); }
  }
  return g;
}

// ---------------------------------------------------------------- front figure
function drawFrontFigure(p, j, muscles, { ghost = false, glow }) {
  const g = svg('g', { class: ghost ? 'il-ghost' : '' });
  const hl = (k) => muscles.includes(k);
  const F = FRONT;
  const part = (d, cls) => { halo(g, d, ghost); g.appendChild(P(d, ghost ? 'il-skin' : cls)); };

  // legs
  const legSide = (Hh, K, A, sgn) => {
    part(taper(Hh, K, ST.thigh), 'il-skin'); part(taper(K, A, ST.shin), 'il-skin');
    if (!ghost) g.appendChild(P(taper(Hh, K, ST.thigh, { t0: 0, t1: 0.58, grow: 1.4 }), 'il-shorts'));
    const shoeD = taper([A[0] - sgn * 1, A[1] + 3], [A[0] + sgn * 12, A[1] + 4.5], ST.shoe);
    part(shoeD, 'il-shoe');
  };
  legSide(j.HL, j.KL, j.AL, -1); legSide(j.HR, j.KR, j.AR, 1);

  // torso: broad shoulders tapering to the waist
  const top = j.S[1] + 4; const bottom = j.H[1] + 9; const cx = j.H[0];
  const rowsA = [[0, 26], [0.22, 25.5], [0.5, 20], [0.75, 19], [1, 21.5]];
  const pts = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([cx - widthAt(rowsA, t), top + (bottom - top) * t]); }
  const pts2 = [];
  for (let i = 6; i >= 0; i--) { const t = i / 6; pts2.push([cx + widthAt(rowsA, t), top + (bottom - top) * t]); }
  const torsoD = ring([[cx - 11, top - 3], [cx, top - 4.5], [cx + 11, top - 3], ...pts2, [cx, bottom + 2], ...pts]);
  part(torsoD, 'il-skin');
  if (!ghost) {
    const shirtBottom = top + (bottom - top) * 0.8;
    const sp = []; const sp2 = [];
    for (let i = 0; i <= 5; i++) { const t = (i / 5) * 0.8; sp.push([cx - widthAt(rowsA, t) - 0.8, top + (bottom - top) * t]); sp2.push([cx + widthAt(rowsA, t) + 0.8, top + (bottom - top) * t]); }
    g.appendChild(P(ring([[cx - 11, top - 3.4], [cx, top - 5], [cx + 11, top - 3.4], ...sp2, [cx + 8, shirtBottom + 1], [cx - 8, shirtBottom + 1], ...sp.reverse()]), 'il-shirt'));
    const sh = [[cx - 21, shirtBottom - 1], [cx + 21, shirtBottom - 1], [cx + 22.5, bottom + 1], [cx, bottom + 4], [cx - 22.5, bottom + 1]];
    g.appendChild(P(ring(sh), 'il-shorts'));
    if (hl('chest')) g.appendChild(P(ring([[cx - 17, top + 5], [cx, top + 3], [cx + 17, top + 5], [cx + 15, top + 30], [cx, top + 33], [cx - 15, top + 30]]), 'il-muscle', { filter: glow }));
  }

  // neck + head
  part(taper([cx, j.S[1] + 2], [cx, j.C[1] + 4], ST.neck), 'il-skin');
  g.appendChild(svg('circle', { cx: n1(j.C[0]), cy: n1(j.C[1]), r: 16.8, class: ghost ? 'il-ghost-none' : 'il-halo' }));
  g.appendChild(svg('circle', { cx: n1(j.C[0]), cy: n1(j.C[1]), r: 15, class: 'il-skin' }));
  if (!ghost) {
    g.appendChild(P(ring([[j.C[0] - 15.2, j.C[1] + 1], [j.C[0] - 14, j.C[1] - 9], [j.C[0] - 7, j.C[1] - 15], [j.C[0] + 4, j.C[1] - 15.5], [j.C[0] + 13, j.C[1] - 10], [j.C[0] + 15.2, j.C[1] + 1], [j.C[0] + 10, j.C[1] - 7], [j.C[0], j.C[1] - 9.5], [j.C[0] - 10, j.C[1] - 7]]), 'il-hair'));
    g.appendChild(svg('circle', { cx: n1(j.C[0] - 5.2), cy: n1(j.C[1] + 1), r: 1.35, class: 'il-eye' }));
    g.appendChild(svg('circle', { cx: n1(j.C[0] + 5.2), cy: n1(j.C[1] + 1), r: 1.35, class: 'il-eye' }));
  }

  // arms
  const armSide = (S, E, W, sgn) => {
    part(taper(E, W, ST.fa), 'il-skin'); part(taper(S, E, ST.ua), 'il-skin');
    if (!ghost) {
      g.appendChild(P(taper(S, E, ST.ua, { t0: 0, t1: 0.36, grow: 1.4 }), 'il-shirt'));
      g.appendChild(svg('circle', { cx: n1(S[0]), cy: n1(S[1]), r: 10, class: 'il-shirt' }));
    }
    g.appendChild(svg('circle', { cx: n1(W[0]), cy: n1(W[1]), r: 5.8, class: 'il-skin' }));
    if (!ghost && (hl('biceps') || hl('triceps'))) g.appendChild(P(fusiform(S, E, 6.6, 0.14, 0.92), 'il-muscle', { filter: glow }));
    if (!ghost && (hl('shoulders') || hl('rear'))) g.appendChild(svg('circle', { cx: n1(S[0]), cy: n1(S[1]), r: 8.6, class: 'il-muscle', filter: p.glow }));
  };
  armSide(j.SL, j.EL, j.WL, -1); armSide(j.SR, j.ER, j.WR, 1);
  void F;
  return g;
}

// ---------------------------------------------------------------- scene props
const num = (v) => n1(v);
function drawable(d) {
  switch (d.k) {
    case 'line': return svg('polyline', { points: d.pts.map((q) => `${num(q[0])},${num(q[1])}`).join(' '), class: `il-line il-${d.c || 'eq'}`, 'stroke-width': d.w || 4, 'stroke-linecap': d.cap || 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': d.dash });
    case 'poly': return svg('polygon', { points: d.pts.map((q) => `${num(q[0])},${num(q[1])}`).join(' '), class: `il-poly il-${d.c || 'eq'}` });
    case 'circle': return svg('circle', { cx: num(d.x), cy: num(d.y), r: d.r, class: `il-circ il-${d.c || 'plate'}` });
    case 'rrect': return svg('rect', { x: num(d.x - d.w / 2), y: num(d.y - d.h / 2), width: d.w, height: d.h, rx: d.r ?? 3, class: `il-poly il-${d.c || 'eq'}`, transform: d.rot ? `rotate(${d.rot} ${num(d.x)} ${num(d.y)})` : null });
    case 'text': return svg('text', { x: num(d.x), y: num(d.y), class: 'il-tag', 'text-anchor': d.anchor || 'middle' }, d.s);
    case 'arc': {
      const pts = [];
      for (let i = 0; i <= 14; i++) { const a = d.a0 + (d.da * i) / 14; pts.push([d.cx + Math.cos(a * D) * d.r, d.cy + Math.sin(a * D) * d.r]); }
      const mid = d.a0 + d.da / 2; const lp = [d.cx + Math.cos(mid * D) * (d.r + 13), d.cy + Math.sin(mid * D) * (d.r + 13) + 3.6];
      return svg('g', { class: 'il-angle' },
        svg('polyline', { points: pts.map((q) => `${num(q[0])},${num(q[1])}`).join(' '), fill: 'none' }),
        d.label ? svg('text', { x: num(lp[0]), y: num(lp[1]), 'text-anchor': 'middle' }, d.label) : null);
    }
    default: return null;
  }
}

function growBox(b, x, y, r = 0) {
  b.x0 = Math.min(b.x0, x - r); b.x1 = Math.max(b.x1, x + r);
  b.y0 = Math.min(b.y0, y - r); b.y1 = Math.max(b.y1, y + r);
}
function growDrawable(b, d) {
  if (d.k === 'circle') growBox(b, d.x, d.y, d.r);
  else if (d.k === 'rrect') growBox(b, d.x, d.y, Math.max(d.w, d.h) / 2);
  else if (d.k === 'line' || d.k === 'poly') for (const q of d.pts) growBox(b, q[0], q[1], (d.w || 0) / 2);
  else if (d.k === 'arc') growBox(b, d.cx, d.cy, d.r + 18);
  else if (d.k === 'text') growBox(b, d.x, d.y, 12);
}

function arrow(from, to, dim) {
  const dx = to[0] - from[0]; const dy = to[1] - from[1]; const len = Math.hypot(dx, dy);
  if (len < 34) return null;
  const ux = dx / len; const uy = dy / len;
  const a = [from[0] + ux * 17, from[1] + uy * 17]; const b = [to[0] - ux * 17, to[1] - uy * 17];
  const bulge = Math.min(24, len * 0.18);
  const c = [(a[0] + b[0]) / 2 - uy * bulge, (a[1] + b[1]) / 2 + ux * bulge];
  const tx = b[0] - c[0]; const ty = b[1] - c[1]; const tl = Math.hypot(tx, ty) || 1;
  const hx = tx / tl; const hy = ty / tl;
  const head = [[b[0], b[1]], [b[0] - hx * 12 - hy * 7, b[1] - hy * 12 + hx * 7], [b[0] - hx * 12 + hy * 7, b[1] - hy * 12 - hx * 7]];
  return svg('g', { class: `il-arrow${dim ? ' dim' : ''}` },
    svg('path', { d: `M${num(a[0])},${num(a[1])} Q${num(c[0])},${num(c[1])} ${num(b[0] - hx * 7)},${num(b[1] - hy * 7)}`, fill: 'none' }),
    svg('polygon', { points: head.map((q) => `${num(q[0])},${num(q[1])}`).join(' ') }));
}

let uid = 0;

export function renderScene(scene) {
  const muscles = scene.muscles || [];
  const view = scene.view || 'side';
  const solve = view === 'front' ? solveFront : solveSide;
  const solved = scene.frames.map((f) => solve(f.pose));
  const props = scene.frames.map((f, i) => {
    const out = scene.draw(solved[i], i) || {};
    return { back: flat(out.back), front: flat(out.front), ann: [...flat(out.ann), ...flat(scene.ann ? scene.ann(solved[i], i) : [])], track: out.track };
  });

  const bb = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  solved.forEach((j) => { for (const k of Object.keys(j)) growBox(bb, j[k][0], j[k][1], k === 'C' ? LEN.headR + 4 : 11); });
  props.forEach((pr) => [...pr.back, ...pr.front, ...pr.ann].forEach((d) => growDrawable(bb, d)));
  growBox(bb, 0, 0);
  if (props[0].track && props[1].track) { growBox(bb, props[0].track[0], props[0].track[1], 24); growBox(bb, props[1].track[0], props[1].track[1], 24); }
  const pad = 22;
  let x0 = bb.x0 - pad; let x1 = bb.x1 + pad; const y0b = bb.y0 - pad; const y1 = Math.max(bb.y1, 0) + 22;
  let y0 = y0b;
  const w = x1 - x0; const hgt = y1 - y0;
  const aspect = Math.max(0.85, Math.min(2.1, w / hgt));
  if (w / hgt < aspect) { const nw = hgt * aspect; x0 -= (nw - w) / 2; x1 += (nw - w) / 2; } else { const nh = w / aspect; y0 -= (nh - hgt); }
  const vb = [x0, y0, x1 - x0, y1 - y0];
  // soft contact shadow under the feet
  const feet = solved.flatMap((j) => (j.A ? [j.A[0]] : [j.AL[0], j.AR[0]]));
  const fx = feet.reduce((a, b) => a + b, 0) / (feet.length || 1);

  return scene.frames.map((f, i) => {
    const id = `il${uid++}`;
    const s = svg('svg', { viewBox: vb.map((q) => q.toFixed(1)).join(' '), class: 'il-svg', style: `aspect-ratio:${aspect.toFixed(3)}`, role: 'img', 'aria-label': `${scene.name || 'Exercise'} — ${i === 0 ? 'start' : 'finish'} position`, preserveAspectRatio: 'xMidYMax meet' });
    const defs = svg('defs', {},
      svg('filter', { id: `${id}-g`, x: '-30%', y: '-30%', width: '160%', height: '160%' },
        svg('feGaussianBlur', { stdDeviation: 1.5, result: 'b' }),
        svg('feMerge', {}, svg('feMergeNode', { in: 'b' }), svg('feMergeNode', { in: 'SourceGraphic' }))));
    s.appendChild(defs);
    s.appendChild(svg('rect', { x: vb[0], y: 0, width: vb[2], height: vb[3] + 40, class: 'il-floor' }));
    s.appendChild(svg('line', { x1: vb[0], x2: vb[0] + vb[2], y1: 0, y2: 0, class: 'il-floorline' }));
    s.appendChild(svg('ellipse', { cx: n1(fx), cy: 3, rx: 78, ry: 5, class: 'il-shadow' }));
    props[i].back.forEach((d) => { const el = drawable(d); if (el) s.appendChild(el); });
    const glow = `url(#${id}-g)`;
    const draw = view === 'front' ? drawFrontFigure : drawSideFigure;
    // faint ghost of the other position shows the range of motion
    if (scene.ghost !== false) {
      const other = 1 - i;
      const og = draw(scene.frames[other].pose, solved[other], muscles, { ghost: true, glow });
      s.appendChild(og);
    }
    const main = draw(f.pose, solved[i], muscles, { glow });
    s.appendChild(main);
    props[i].front.forEach((d) => { const el = drawable(d); if (el) s.appendChild(el); });
    props[i].ann.forEach((d) => { const el = drawable(d); if (el) s.appendChild(el); });
    const tA = props[0].track; const tB = props[1].track;
    if (tA && tB) { const a = i === 0 ? arrow(tA, tB, false) : arrow(tB, tA, true); if (a) s.appendChild(a); }
    return s;
  });
}

// The UI block: both positions side by side (stacked on narrow screens) + what each shows.
export function exerciseFigure(id) {
  const scene = SCENES[id];
  if (!scene) return null;
  const svgs = renderScene(scene);
  const labels = [scene.frames[0].label || 'Start', scene.frames[1].label || 'Finish'];
  const muscles = (scene.muscles || []).map((m) => MUSCLE_LABEL[m] || m);
  return h('figure', { class: 'il' },
    h('div', { class: 'il-frames' }, svgs.map((s, i) => h('div', { class: 'il-frame' },
      h('div', { class: 'il-frame-label' }, h('span', { class: 'il-step' }, String(i + 1)), labels[i]),
      s,
      scene.frames[i].cue ? h('p', { class: 'il-cue' }, scene.frames[i].cue) : null))),
    h('figcaption', { class: 'il-caption' },
      muscles.length ? h('span', { class: 'il-legend' }, h('i', { class: 'il-swatch' }), `Working: ${muscles.join(' · ')}`) : null,
      scene.ghost === false ? null : h('span', { class: 'il-legend' }, h('i', { class: 'il-swatch il-swatch-ghost' }), 'Faint outline = the other position'),
      scene.note ? h('span', { class: 'il-note' }, scene.note) : null));
}
