// Renders the two-frame (start / finish) exercise illustrations as inline SVG.
// Drawing only; geometry lives in lib/rig.js and the per-exercise scenes in data/illustrations.js.

import { h, svg } from '../lib/dom.js';
import { solveSide, solveFront, LEN, FRONT, mix } from '../lib/rig.js';
import { SCENES } from '../data/illustrations.js';

const MUSCLE_LABEL = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Core', rear: 'Rear delts',
};

export const hasIllustration = (id) => !!SCENES[id];

// ---- bounding boxes (so both frames share one viewBox that fits everything)
function grow(b, x, y, r = 0) {
  b.x0 = Math.min(b.x0, x - r); b.x1 = Math.max(b.x1, x + r);
  b.y0 = Math.min(b.y0, y - r); b.y1 = Math.max(b.y1, y + r);
}
function growDrawable(b, d) {
  if (d.k === 'circle') grow(b, d.x, d.y, d.r);
  else if (d.k === 'line' || d.k === 'poly') for (const p of d.pts) grow(b, p[0], p[1], (d.w || 0) / 2);
  else if (d.k === 'text') grow(b, d.x, d.y, 12);
}

// ---- drawing primitives
const cls = (...c) => c.filter(Boolean).join(' ');
// Every body part gets a thin background-coloured outline so overlapping limbs stay distinguishable.
function limb(a, b, w, c, outline = true) {
  const main = svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls('il-limb', c), 'stroke-width': w });
  if (!outline) return main;
  return svg('g', {}, svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'il-outline', 'stroke-width': w + 3.5 }), main);
}
function dot(p, r, c, outline = true) {
  const main = svg('circle', { cx: p[0], cy: p[1], r, class: cls('il-dot', c) });
  if (!outline) return main;
  return svg('g', {}, svg('circle', { cx: p[0], cy: p[1], r: r + 1.75, class: 'il-dot-outline' }), main);
}

function drawable(d) {
  switch (d.k) {
    case 'line': return svg('polyline', { points: d.pts.map((p) => p.join(',')).join(' '), class: cls('il-line', `il-${d.c || 'eq'}`), 'stroke-width': d.w || 4, 'stroke-linecap': d.cap || 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': d.dash });
    case 'poly': return svg('polygon', { points: d.pts.map((p) => p.join(',')).join(' '), class: cls('il-poly', `il-${d.c || 'eq'}`) });
    case 'circle': return svg('circle', { cx: d.x, cy: d.y, r: d.r, class: cls('il-circ', `il-${d.c || 'plate'}`) });
    case 'text': return svg('text', { x: d.x, y: d.y, class: 'il-tag', 'text-anchor': d.anchor || 'middle' }, d.s);
    default: return null;
  }
}

function isHL(muscles, key) { return muscles.includes(key); }

function drawSide(p, muscles, props) {
  const j = solveSide(p);
  const g = svg('g');
  const hl = (k) => isHL(muscles, k);
  const W = { torsoLo: 27, torsoHi: 31, th: 19, sh: 13, ua: 12, fa: 10 };

  (props.back || []).forEach((d) => g.appendChild(drawable(d)));
  // far limbs
  g.appendChild(limb(j.H, j.K2, W.th, 'far'));
  g.appendChild(limb(j.K2, j.A2, W.sh, 'far'));
  g.appendChild(limb(j.A2, j.T2, 9, 'far'));
  g.appendChild(limb(j.S, j.E2, W.ua, 'far'));
  g.appendChild(limb(j.E2, j.W2, W.fa, 'far'));
  g.appendChild(dot(j.W2, 6, 'far'));
  // torso + head
  g.appendChild(limb(j.H, j.M, W.torsoLo, ''));
  g.appendChild(limb(j.M, j.S, W.torsoHi, ''));
  g.appendChild(limb(j.S, j.C, 9, ''));
  g.appendChild(dot(j.C, LEN.headR, ''));
  // target-muscle patches sit on the relevant side of the torso
  const patch = (a, b, off, w) => {
    const front = [Math.cos((p.torso + 90) * Math.PI / 180) * off, Math.sin((p.torso + 90) * Math.PI / 180) * off];
    const pt = (t) => [j.H[0] + (j.S[0] - j.H[0]) * t + front[0], j.H[1] + (j.S[1] - j.H[1]) * t + front[1]];
    g.appendChild(limb(pt(a), pt(b), w, 'hl', false));
  };
  if (hl('chest')) patch(0.58, 0.97, 7, 19);
  if (hl('back')) patch(0.4, 0.95, -8, 19);
  if (hl('core')) patch(0.08, 0.5, 8, 15);
  if (hl('glutes')) {
    const bk = [Math.cos((p.torso - 90) * Math.PI / 180) * 5, Math.sin((p.torso - 90) * Math.PI / 180) * 5];
    g.appendChild(dot([j.H[0] + bk[0], j.H[1] + bk[1]], 14, 'hl', false));
  }
  if (hl('rear')) g.appendChild(dot(j.S, 12, 'hl', false));
  // near leg
  g.appendChild(limb(j.H, j.K, W.th, hl('quads') || hl('hamstrings') ? 'hl' : ''));
  g.appendChild(limb(j.K, j.A, W.sh, hl('calves') ? 'hl' : ''));
  g.appendChild(svg('line', { x1: j.A[0] - Math.cos((p.foot ?? 0) * Math.PI / 180) * 6, y1: j.A[1] - Math.sin((p.foot ?? 0) * Math.PI / 180) * 6 + 2, x2: j.T[0], y2: j.T[1] + 2, class: 'il-limb', 'stroke-width': 10 }));
  g.appendChild(dot(j.K, 7.5, hl('quads') || hl('hamstrings') ? 'hl' : ''));
  // near arm
  g.appendChild(limb(j.S, j.E, W.ua, hl('biceps') || hl('triceps') ? 'hl' : ''));
  g.appendChild(limb(j.E, j.W, W.fa, ''));
  g.appendChild(dot(j.S, 9, hl('shoulders') ? 'hl' : ''));
  g.appendChild(dot(j.E, 6, hl('biceps') || hl('triceps') ? 'hl' : ''));
  g.appendChild(dot(j.W, 6.5, ''));
  (props.front || []).forEach((d) => g.appendChild(drawable(d)));
  return { g, j };
}

function drawFront(p, muscles, props) {
  const j = solveFront(p);
  const g = svg('g');
  const hl = (k) => muscles.includes(k);
  (props.back || []).forEach((d) => g.appendChild(drawable(d)));
  // legs
  g.appendChild(limb(j.HL, j.KL, 20, '')); g.appendChild(limb(j.KL, j.AL, 14, ''));
  g.appendChild(limb(j.HR, j.KR, 20, '')); g.appendChild(limb(j.KR, j.AR, 14, ''));
  const foot = (a, s) => svg('line', { x1: a[0] - s * 4, y1: a[1] + 3, x2: a[0] + s * 11, y2: a[1] + 3, class: 'il-limb', 'stroke-width': 9 });
  g.appendChild(foot(j.AL, -1)); g.appendChild(foot(j.AR, 1));
  // torso: shoulders wider than hips
  const t = j.S[1] + 4;
  g.appendChild(svg('polygon', { points: [[j.SL[0] - 2, t], [j.SR[0] + 2, t], [j.HR[0] + 4, j.H[1] + 6], [j.HL[0] - 4, j.H[1] + 6]].map((q) => q.join(',')).join(' '), class: 'il-limb-fill', 'stroke-linejoin': 'round', 'stroke-width': 14 }));
  if (hl('chest') || hl('back')) g.appendChild(svg('polygon', { points: [[j.SL[0] + 4, t + 6], [j.SR[0] - 4, t + 6], [j.SR[0] - 8, t + 36], [j.SL[0] + 8, t + 36]].map((q) => q.join(',')).join(' '), class: 'il-limb-fill hl', 'stroke-linejoin': 'round', 'stroke-width': 8 }));
  g.appendChild(limb(j.S, j.C, 10, '')); g.appendChild(dot(j.C, LEN.headR, ''));
  // arms
  const cap = hl('shoulders') || hl('rear') ? 'hl' : '';
  g.appendChild(dot(j.SL, 11, cap)); g.appendChild(dot(j.SR, 11, cap));
  g.appendChild(limb(j.SL, j.EL, 12, hl('biceps') || hl('triceps') ? 'hl' : '')); g.appendChild(limb(j.EL, j.WL, 10, ''));
  g.appendChild(limb(j.SR, j.ER, 12, hl('biceps') || hl('triceps') ? 'hl' : '')); g.appendChild(limb(j.ER, j.WR, 10, ''));
  g.appendChild(dot(j.WL, 6.5, '')); g.appendChild(dot(j.WR, 6.5, ''));
  (props.front || []).forEach((d) => g.appendChild(drawable(d)));
  return { g, j };
}

function arrow(from, to, dim) {
  const dx = to[0] - from[0]; const dy = to[1] - from[1]; const len = Math.hypot(dx, dy);
  if (len < 34) return null;
  const ux = dx / len; const uy = dy / len;
  const a = [from[0] + ux * 16, from[1] + uy * 16]; const b = [to[0] - ux * 16, to[1] - uy * 16];
  const bulge = Math.min(24, len * 0.18);
  const c = [(a[0] + b[0]) / 2 - uy * bulge, (a[1] + b[1]) / 2 + ux * bulge];
  // arrow head aligned with the curve end
  const tx = b[0] - c[0]; const ty = b[1] - c[1]; const tl = Math.hypot(tx, ty) || 1;
  const hx = tx / tl; const hy = ty / tl;
  const head = [[b[0], b[1]], [b[0] - hx * 11 - hy * 6.5, b[1] - hy * 11 + hx * 6.5], [b[0] - hx * 11 + hy * 6.5, b[1] - hy * 11 - hx * 6.5]];
  return svg('g', { class: cls('il-arrow', dim ? 'dim' : '') },
    svg('path', { d: `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0] - hx * 6},${b[1] - hy * 6}`, fill: 'none' }),
    svg('polygon', { points: head.map((q) => q.join(',')).join(' ') }));
}

export function renderScene(scene) {
  const muscles = scene.muscles || [];
  const view = scene.view || 'side';
  const frames = scene.frames.map((f, i) => {
    const solved = view === 'front' ? solveFront(f.pose) : solveSide(f.pose);
    return { f, solved, props: scene.draw(solved, i) };
  });
  const bb = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  const out = frames.map(({ f, props }) => (view === 'front' ? drawFront(f.pose, muscles, props) : drawSide(f.pose, muscles, props)));
  out.forEach(({ j }, i) => {
    for (const k of Object.keys(j)) grow(bb, j[k][0], j[k][1], k === 'C' ? LEN.headR + 3 : 9);
    for (const d of [...(frames[i].props.back || []), ...(frames[i].props.front || [])]) growDrawable(bb, d);
  });
  grow(bb, 0, 0); // floor
  const trackA = frames[0].props.track; const trackB = frames[1].props.track;
  if (trackA && trackB) { grow(bb, trackA[0], trackA[1], 24); grow(bb, trackB[0], trackB[1], 24); }
  const pad = 20;
  let x0 = bb.x0 - pad; let x1 = bb.x1 + pad; let y0 = bb.y0 - pad; let y1 = Math.max(bb.y1, 0) + 16;
  const w = x1 - x0; const hgt = y1 - y0;
  const aspect = Math.max(0.85, Math.min(1.5, w / hgt));
  if (w / hgt < aspect) { const nw = hgt * aspect; x0 -= (nw - w) / 2; x1 += (nw - w) / 2; } else { const nh = w / aspect; y0 -= (nh - hgt); }
  const vb = [x0, y0, x1 - x0, y1 - y0];
  return out.map(({ g }, i) => {
    const s = svg('svg', { viewBox: vb.map((n) => n.toFixed(1)).join(' '), class: 'il-svg', style: `aspect-ratio:${aspect.toFixed(3)}`, role: 'img', 'aria-label': `${scene.name || 'Exercise'} — ${i === 0 ? 'start' : 'finish'} position`, preserveAspectRatio: 'xMidYMax meet' });
    s.appendChild(svg('line', { x1: vb[0], x2: vb[0] + vb[2], y1: 0, y2: 0, class: 'il-floorline' }));
    s.appendChild(g);
    if (trackA && trackB) {
      const a = i === 0 ? arrow(trackA, trackB, false) : arrow(trackB, trackA, true);
      if (a) s.appendChild(a);
    }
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
      scene.note ? h('span', { class: 'il-note' }, scene.note) : null));
}
