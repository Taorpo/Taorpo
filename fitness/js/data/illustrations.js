// Exercise illustrations: one scene per built-in exercise id, each with a START and a FINISH pose.
// Poses are angles/targets for the figure rig in lib/rig.js; `draw` adds the equipment around it.
// Scene coordinates: x right, y DOWN, floor at y = 0.

import { add } from '../lib/rig.js';

// ---------- drawing helpers (return primitives understood by ui/illustration.js)
const line = (pts, w, c = 'eq', extra = {}) => ({ k: 'line', pts, w, c, ...extra });
// normal of a→b pointing "up" on screen (for highlights on pads and bars)
const upNormal = (a, b) => {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len; let ny = dx / len;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  return [nx, ny];
};
const rod = (a, b, w = 5) => {
  const [nx, ny] = upNormal(a, b); const o = w * 0.2;
  return [line([a, b], w, 'eq'), line([[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]], Math.max(1.2, w * 0.28), 'eq-hl')];
};
const pad = (a, b, w = 10) => {
  const [nx, ny] = upNormal(a, b); const o = w * 0.22;
  return [line([a, b], w, 'pad'), line([[a[0] + nx * o, a[1] + ny * o], [b[0] + nx * o, b[1] + ny * o]], Math.max(1.6, w * 0.26), 'pad-hl')];
};
const circ = (p, r, c = 'plate') => ({ k: 'circle', x: p[0], y: p[1], r, c });
const hex = (p, r) => ({ k: 'poly', c: 'plate', pts: Array.from({ length: 6 }, (_, i) => [p[0] + Math.cos((i * 60 + 30) * Math.PI / 180) * r, p[1] + Math.sin((i * 60 + 30) * Math.PI / 180) * r]) });
const dumbbell = (p) => [hex(p, 12.5), circ(p, 7.2, 'rim'), circ(p, 3.6, 'plate-in')];
const barbell = (p) => [circ(p, 21, 'rim'), circ(p, 18, 'plate'), circ(p, 8.5, 'eq'), circ(p, 3.4, 'plate-in')];
const handle = (p) => [circ(p, 5.2, 'eq'), circ(p, 2.2, 'plate-in')];
const cableLine = (a, b) => line([a, b], 1.7, 'cable');
const pulley = (p) => [circ(p, 9, 'eq'), circ(p, 6.2, 'eq-hl'), circ(p, 2.6, 'plate-in')];
const tag = (x, y, s) => ({ k: 'text', x, y, s });
const guide = (a, b) => line([a, b], 1.6, 'guide', { dash: '5 5', cap: 'butt' });
// joint-angle callout: arc at v between the directions to p1 and p2
const angle = (v, p1, p2, label, r = 22) => {
  const a1 = Math.atan2(p1[1] - v[1], p1[0] - v[0]) * 180 / Math.PI; const a2 = Math.atan2(p2[1] - v[1], p2[0] - v[0]) * 180 / Math.PI;
  const da = ((a2 - a1 + 540) % 360) - 180;
  return { k: 'arc', cx: v[0], cy: v[1], r, a0: a1, da, label: label ?? `${Math.round(Math.abs(da))}°` };
};
// weight stack column (cable machines)
const stack = (x, top, bottom, w = 24) => {
  const out = [{ k: 'rrect', x, y: (top + bottom) / 2, w, h: bottom - top, r: 2, c: 'stack' }];
  for (let y = top + 8; y < bottom - 4; y += 9) out.push(line([[x - w / 2 + 2, y], [x + w / 2 - 2, y]], 1.2, 'eq-hl', { cap: 'butt' }));
  return out;
};

// flat bench: pad surface at y = -top
const flatBench = (x0, x1, top = 58) => [
  rod([x0 + 16, -top + 8], [x0 + 16, -3], 5), rod([x1 - 16, -top + 8], [x1 - 16, -3], 5),
  line([[x0 + 6, -2], [x0 + 28, -2]], 4, 'eq'), line([[x1 - 28, -2], [x1 - 6, -2]], 4, 'eq'),
  pad([x0 + 5, -top + 5], [x1 - 5, -top + 5], 11),
];
// point at distance s along the torso and o to its BACK side (used for back pads)
const alongTorso = (H, torso, s, o) => {
  const a = add(H, torso, s);
  return add(a, torso - 90, o);
};
const backPad = (j, torso, s0 = -16, s1 = 130, o = 21) => pad(alongTorso(j.H, torso, s0, o), alongTorso(j.H, torso, s1, o), 11);
const seat = (x0, x1, top = 62) => [
  rod([(x0 + x1) / 2, -top + 10], [(x0 + x1) / 2, -3], 6),
  line([[(x0 + x1) / 2 - 20, -2], [(x0 + x1) / 2 + 20, -2]], 5, 'eq'),
  pad([x0, -top + 5], [x1, -top + 5], 11),
];

export const SCENES = {};
const def = (id, scene) => { SCENES[id] = { name: scene.name || id, ...scene }; };

// ======================================================================= PUSH
const liePose = (arm, uaS) => ({
  hip: [0, -72], torso: 180, ankle: [68, -9], knee: -1, foot: 0, arm, uaS, head: 0,
});

def('db-chest-press', {
  name: 'Dumbbell chest press', muscles: ['chest', 'triceps', 'shoulders'],
  note: 'Shown lying on a flat bench, seen from the side.',
  frames: [
    { pose: liePose([62, -92], 0.55), label: 'Start', cue: 'Dumbbells beside mid-chest, forearms vertical, shoulder blades pinched.' },
    { pose: liePose([-92, -92], 1), label: 'Finish', cue: 'Press up until arms are nearly straight. Stop before the weights touch.' },
  ],
  draw: (j) => ({ back: flatBench(-132, 40), front: dumbbell(j.W), track: j.W }),
});

def('barbell-bench-press', {
  name: 'Barbell bench press', muscles: ['chest', 'triceps', 'shoulders'],
  note: 'Use safety arms or a spotter. Feet stay flat on the floor.',
  frames: [
    { pose: liePose([60, -92], 0.5), label: 'Start', cue: 'Bar touches mid-chest, wrists stacked over elbows.' },
    { pose: liePose([-92, -92], 1), label: 'Finish', cue: 'Drive the bar up until arms are straight, shoulders stay on the bench.' },
  ],
  draw: (j) => ({
    back: flatBench(-132, 40),
    front: barbell(j.W), track: j.W,
  }),
});

def('push-up', {
  name: 'Push-up', muscles: ['chest', 'triceps', 'shoulders', 'core'],
  note: 'Body stays in one straight line from head to heels.',
  frames: [
    { pose: { ankle: [-124, -26], leg: [160, 160], torso: -20, foot: 72, hand: [64, -7], elbow: 1, head: -10 }, label: 'Start', cue: 'Hands under shoulders, core tight, hips level with your body line.' },
    { pose: { ankle: [-124, -26], leg: [174, 174], torso: -6, foot: 72, hand: [64, -7], elbow: 1, head: -10 }, label: 'Finish', cue: 'Lower until your chest is just above the floor, elbows about 45° from your body.' },
  ],
  draw: (j) => ({ back: [], front: [], track: j.S }),
});

const inclinePose = (arm, uaS) => ({
  hip: [0, -66], torso: -120, ankle: [62, -9], knee: -1, foot: 0, arm, uaS, head: -4,
});
const inclineBench = (j) => [
  backPad(j, -120, -14, 150, 21),
  pad([-14, -52], [46, -52], 10), rod([16, -46], [16, 0], 6),
  rod([-30, -40], [-62, 0], 5),
];

def('incline-db-press', {
  name: 'Incline dumbbell press', muscles: ['chest', 'shoulders', 'triceps'],
  note: 'Bench set to roughly 30°.',
  frames: [
    { pose: inclinePose([68, -96], 0.6), label: 'Start', cue: 'Dumbbells at upper chest, forearms vertical.' },
    { pose: inclinePose([-96, -96], 1), label: 'Finish', cue: 'Press up and slightly in. Keep shoulder blades on the bench.' },
  ],
  draw: (j) => ({ back: inclineBench(j), front: dumbbell(j.W), track: j.W }),
});

def('incline-machine-press', {
  name: 'Incline machine press', muscles: ['chest', 'shoulders', 'triceps'],
  note: 'Adjust the seat so the handles line up with your upper chest.',
  frames: [
    { pose: { hip: [0, -66], torso: -112, ankle: [62, -9], knee: -1, foot: 0, arm: [50, -30], uaS: 0.7, faS: 0.9, head: -4 }, label: 'Start', cue: 'Handles at upper-chest height, elbows just behind the handles.' },
    { pose: { hip: [0, -66], torso: -112, ankle: [62, -9], knee: -1, foot: 0, arm: [-52, -52], uaS: 1, head: -4 }, label: 'Finish', cue: 'Press out and up until arms are nearly straight; do not lock out hard.' },
  ],
  draw: (j) => ({
    back: [backPad(j, -112, -14, 150, 21), ...seat(-16, 40, 52), rod([-40, 0], [-86, -170], 6)],
    front: [...handle(j.W), line([j.W, [-62, -128]], 6, 'eq')], track: j.W,
  }),
});

def('machine-chest-press', {
  name: 'Machine chest press', muscles: ['chest', 'triceps', 'shoulders'],
  note: 'Set the seat so the handles sit at mid-chest.',
  frames: [
    { pose: { hip: [0, -66], torso: -94, ankle: [60, -9], knee: -1, foot: 0, arm: [100, -5], uaS: 0.75, faS: 1 }, label: 'Start', cue: 'Handles at mid-chest, shoulder blades back against the pad.' },
    { pose: { hip: [0, -66], torso: -94, ankle: [60, -9], knee: -1, foot: 0, arm: [-2, -2], uaS: 1 }, label: 'Finish', cue: 'Press straight out until arms are nearly straight.' },
  ],
  draw: (j) => ({
    back: [backPad(j, -94, -10, 130, 21), ...seat(-14, 36, 52), rod([-40, 0], [-40, -190], 6)],
    front: [...handle(j.W), line([j.W, [-34, j.W[1] + 6]], 6, 'eq')], track: j.W,
  }),
});

// seated shoulder press (db): back support slightly reclined
const seatedPress = (arm, uaS, faS = 1) => ({
  hip: [0, -76], torso: -100, ankle: [62, -9], knee: -1, foot: 0, arm, uaS, faS, head: 0,
});
def('seated-shoulder-press', {
  name: 'Seated shoulder press', muscles: ['shoulders', 'triceps'],
  note: 'Back stays against the pad; ribs down, no arching.',
  frames: [
    { pose: seatedPress([84, -96], 0.55, 1.05), label: 'Start', cue: 'Dumbbells at ear height, forearms vertical.' },
    { pose: seatedPress([-92, -92], 1), label: 'Finish', cue: 'Press overhead until arms are nearly straight, then lower with control.' },
  ],
  draw: (j) => ({ back: [backPad(j, -100, -16, 140, 21), ...seat(-20, 34)], front: dumbbell(j.W), track: j.W }),
});

def('machine-shoulder-press', {
  name: 'Machine shoulder press', muscles: ['shoulders', 'triceps'],
  note: 'Seat height: handles start level with your ears.',
  frames: [
    { pose: seatedPress([84, -96], 0.55, 1.05), label: 'Start', cue: 'Handles at shoulder height, forearms vertical.' },
    { pose: seatedPress([-92, -92], 1), label: 'Finish', cue: 'Press overhead without shrugging; stop just short of locking out.' },
  ],
  draw: (j) => ({
    back: [backPad(j, -100, -16, 140, 21), ...seat(-20, 34), rod([-44, 0], [-44, -250], 6), rod([-44, -250], [-8, -262], 5)],
    front: [...handle(j.W)], track: j.W,
  }),
});

def('db-shoulder-press', {
  name: 'Dumbbell shoulder press', muscles: ['shoulders', 'triceps'],
  note: 'Can be done seated or standing; standing is shown.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [84, -92], uaS: 0.55, faS: 1.05 }, label: 'Start', cue: 'Dumbbells at shoulder height, ribs down, glutes tight.' },
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [-90, -90] }, label: 'Finish', cue: 'Press overhead until arms are nearly straight; head slips through.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.W }),
});

// lateral raise family (front view)
const front = (arm, extra = {}) => ({ hip: [0, -129], arm, spread: 4, ...extra });
def('lateral-raise', {
  name: 'Lateral raise', view: 'front', muscles: ['shoulders'],
  note: 'Seen from the front. Lead with the elbows, slight bend in the arms.',
  frames: [
    { pose: front([7, 3]), label: 'Start', cue: 'Dumbbells at your sides, soft elbows, ribs down.' },
    { pose: front([82, 74]), label: 'Finish', cue: 'Raise out to the sides to about shoulder height; lower slowly.' },
  ],
  draw: (j) => ({ back: [], front: [...dumbbell(j.WL), ...dumbbell(j.WR)], track: j.WL }),
});

def('cable-lateral-raise', {
  name: 'Cable lateral raise', view: 'front', muscles: ['shoulders'],
  note: 'Single arm shown. Cable set to the lowest position.',
  frames: [
    { pose: front([6, 2], { arm2: [6, 2] }), label: 'Start', cue: 'Handle in the far hand, arm slightly in front of your body.' },
    { pose: front([82, 74], { arm2: [6, 2] }), label: 'Finish', cue: 'Raise out to the side to shoulder height; control the way down.' },
  ],
  draw: (j) => ({
    back: [rod([112, 0], [112, -40], 6), ...pulley([112, -20]), cableLine([112, -20], j.WL)],
    front: handle(j.WL), track: j.WL,
  }),
});

def('machine-lateral-raise', {
  name: 'Machine lateral raise', view: 'front', muscles: ['shoulders'],
  note: 'Seated; pads rest on the outside of your arms.',
  frames: [
    { pose: front([14, 70], { hip: [0, -76], sit: true }), label: 'Start', cue: 'Elbows bent about 90°, pads against your arms just above the elbows.' },
    { pose: front([84, 70], { hip: [0, -76], sit: true }), label: 'Finish', cue: 'Lift the elbows out to shoulder height; lower slowly.' },
  ],
  draw: (j) => ({
    back: [...seat(-30, 30), rod([0, -76], [0, -260], 8)],
    front: [circ(j.EL, 9, 'pad'), circ(j.ER, 9, 'pad')], track: j.EL,
  }),
});

// ---- triceps
const pushdown = (fore) => ({ ankle: [0, -9], leg: [92, 90], torso: -80, foot: 0, arm: [93, fore], head: -6 });
const highCable = [...stack(95, -280, -22, 20), rod([76, 0], [76, -300], 7), rod([76, -300], [30, -300], 6), ...pulley([34, -292])];
def('triceps-pushdown', {
  name: 'Triceps cable pushdown', muscles: ['triceps'],
  note: 'Elbows stay pinned at your sides the whole time.',
  frames: [
    { pose: pushdown(-12), label: 'Start', cue: 'Elbows tucked at your ribs, forearms about parallel to the floor.' },
    { pose: pushdown(88), label: 'Finish', cue: 'Press down until arms are straight; only the forearms move.' },
  ],
  draw: (j) => ({ back: highCable, front: [cableLine([34, -292], j.W), ...handle(j.W)], track: j.W }),
});

def('overhead-triceps-extension', {
  name: 'Overhead triceps extension', muscles: ['triceps'],
  note: 'One dumbbell held with both hands.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [-86, -88] }, label: 'Start', cue: 'Arms extended overhead, ribs down, upper arms close to your ears.' },
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [-82, 128], faS: 0.95 }, label: 'Finish', cue: 'Bend the elbows to lower the weight behind your head; elbows stay pointing up.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.W }),
});

def('skull-crusher', {
  name: 'Skull crusher', muscles: ['triceps'],
  note: 'EZ bar or dumbbells. Upper arms stay still.',
  frames: [
    { pose: { hip: [0, -72], torso: 180, ankle: [68, -9], knee: -1, foot: 0, arm: [-92, -92] }, label: 'Start', cue: 'Bar above the chest, arms straight, elbows pointing at the ceiling.' },
    { pose: { hip: [0, -72], torso: 180, ankle: [68, -9], knee: -1, foot: 0, arm: [-100, 170] }, label: 'Finish', cue: 'Bend only the elbows to lower the bar toward your forehead.' },
  ],
  draw: (j) => ({ back: flatBench(-132, 40), front: barbell(j.W).slice(0, 1).concat([circ(j.W, 6.5, 'plate-in')]), track: j.W }),
});

def('db-kickback', {
  name: 'Dumbbell kickback', muscles: ['triceps'],
  note: 'Single arm shown; hinge forward with a flat back.',
  frames: [
    { pose: { ankle: [0, -9], leg: [80, 100], torso: -25, foot: 0, arm: [160, 92], head: -10, arm2: [100, 92] }, label: 'Start', cue: 'Upper arm parallel to your torso, elbow bent 90°.' },
    { pose: { ankle: [0, -9], leg: [80, 100], torso: -25, foot: 0, arm: [160, 160], head: -10, arm2: [100, 92] }, label: 'Finish', cue: 'Straighten the elbow, squeeze the triceps, keep the upper arm still.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.W }),
});

// ======================================================================= PULL
const dumbbellSide = (p) => [
  line([[p[0] - 14, p[1]], [p[0] + 14, p[1]]], 4.4, 'eq'),
  { k: 'rrect', x: p[0] - 17, y: p[1], w: 8, h: 22, r: 3, c: 'plate' }, { k: 'rrect', x: p[0] + 17, y: p[1], w: 8, h: 22, r: 3, c: 'plate' },
  { k: 'rrect', x: p[0] - 17, y: p[1], w: 3, h: 15, r: 1.5, c: 'rim' }, { k: 'rrect', x: p[0] + 17, y: p[1], w: 3, h: 15, r: 1.5, c: 'rim' },
];

const pulldownPose = (arm, uaS, torso = -100) => ({ hip: [0, -76], torso, ankle: [60, -9], knee: -1, foot: 0, arm, uaS, head: 0 });
const pulldownRig = (j) => {
  const top = [24, -312];
  return {
    back: [...stack(90, -300, -22, 20), rod([70, 0], [70, -326], 7), rod([70, -326], [16, -326], 6), ...pulley(top), ...seat(-24, 30),
      pad([j.K[0] - 22, j.K[1] - 15], [j.K[0] + 4, j.K[1] - 15], 9)],
    front: [cableLine(top, j.W), circ(j.W, 5, 'eq')], track: j.W,
  };
};
def('lat-pulldown', {
  name: 'Lat pulldown', muscles: ['back', 'biceps'],
  note: 'Grip slightly wider than your shoulders; thighs locked under the pad.',
  frames: [
    { pose: pulldownPose([-80, -80], 1), label: 'Start', cue: 'Arms extended overhead, chest up, a slight lean back.' },
    { pose: pulldownPose([105, -50], 0.85), label: 'Finish', cue: 'Pull the bar to your upper chest, driving the elbows down and back.' },
  ],
  draw: pulldownRig,
});
def('single-arm-pulldown', {
  name: 'Single-arm cable pulldown', muscles: ['back', 'biceps'],
  note: 'One handle, one arm. Keep your torso steady.',
  frames: [
    { pose: pulldownPose([-80, -80], 1, -104), label: 'Start', cue: 'Arm reaching up, ribs down, shoulder relaxed.' },
    { pose: pulldownPose([108, -55], 0.85, -104), label: 'Finish', cue: 'Pull the handle down beside your chest, elbow driving toward your hip.' },
  ],
  draw: pulldownRig,
});

const rowPose = (torso, arm, faS = 1, uaS = 1) => ({ hip: [0, -44], torso, ankle: [112, -54], knee: -1, foot: -72, arm, uaS, faS, head: 0 });
def('seated-cable-row', {
  name: 'Seated cable row', muscles: ['back', 'biceps'],
  note: 'Neutral grip handle shown.',
  frames: [
    { pose: rowPose(-84, [-3, -3]), label: 'Start', cue: 'Sit tall with a soft knee bend, arms reaching forward.' },
    { pose: rowPose(-95, [162, 4]), label: 'Finish', cue: 'Row the handle to your lower ribs and squeeze your shoulder blades together.' },
  ],
  draw: (j) => ({
    back: [line([[-34, -6], [176, -6]], 6, 'eq'), ...seat(-24, 24, 30).slice(0, 1), rod([132, -34], [132, -84], 7), rod([176, 0], [176, -128], 7), ...pulley([176, -112])],
    front: [cableLine([176, -112], j.W), ...handle(j.W)], track: j.W,
  }),
});

def('machine-row', {
  name: 'Machine row', muscles: ['back', 'biceps'],
  note: 'Chest stays against the pad.',
  frames: [
    { pose: { hip: [0, -64], torso: -92, ankle: [62, -9], knee: -1, foot: 0, arm: [-4, -3], uaS: 1 }, label: 'Start', cue: 'Chest on the pad, arms reaching forward, shoulders relaxed.' },
    { pose: { hip: [0, -64], torso: -92, ankle: [62, -9], knee: -1, foot: 0, arm: [160, 6], uaS: 1 }, label: 'Finish', cue: 'Pull the handles back, elbows close to your sides, squeeze your shoulder blades.' },
  ],
  draw: (j) => ({
    back: [...seat(-24, 28, 50), pad([26, -175], [26, -118], 13), rod([26, -118], [44, 0], 6), line([[130, -152], j.W], 6, 'eq'), circ([130, -152], 7, 'eq')],
    front: handle(j.W), track: j.W,
  }),
});

const chestRow = (arm, uaS) => ({ hip: [0, -96], torso: -50, ankle: [-76, -9], knee: -1, foot: 0, arm, uaS, head: -22 });
def('chest-supported-row', {
  name: 'Chest-supported row', muscles: ['back', 'biceps'],
  note: 'Chest stays on the pad so your lower back does no work.',
  frames: [
    { pose: chestRow([90, 90], 1), label: 'Start', cue: 'Chest on the incline pad, arms hanging straight down.' },
    { pose: chestRow([150, 100], 0.9), label: 'Finish', cue: 'Row the dumbbells toward your hips, elbows close; squeeze your shoulder blades.' },
  ],
  draw: (j) => {
    const p0 = alongTorso(j.H, -50, -14, -21); const p1 = alongTorso(j.H, -50, 118, -21);
    return { back: [pad(p0, p1, 11), rod(p0, [p0[0] - 12, 0], 6), rod(p1, [p1[0] + 12, 0], 6)], front: dumbbell(j.W), track: j.W };
  },
});

def('single-arm-db-row', {
  name: 'Single-arm dumbbell row', muscles: ['back', 'biceps'],
  note: 'One hand braced on a bench; flat back.',
  frames: [
    { pose: { hip: [-48, -112], torso: -12, ankle: [-72, -9], knee: -1, foot: 0, arm: [90, 92], arm2: [66, 66], head: -14 }, label: 'Start', cue: 'Free arm hangs straight down, back flat and parallel to the floor.' },
    { pose: { hip: [-48, -112], torso: -12, ankle: [-72, -9], knee: -1, foot: 0, arm: [152, 98], uaS: 0.95, arm2: [66, 66], head: -14 }, label: 'Finish', cue: 'Drive the elbow back toward your hip; the dumbbell travels to your ribs.' },
  ],
  draw: (j) => ({ back: [...flatBench(28, 140, 50)], front: dumbbell(j.W), track: j.W }),
});

def('pull-up', {
  name: 'Pull-up', muscles: ['back', 'biceps'],
  note: 'Full hang to chin over the bar, no swinging.',
  frames: [
    { pose: { hip: [24, -140], torso: -90, leg: [96, 128], foot: 20, hand: [28, -304], elbow: -1, head: 4 }, label: 'Start', cue: 'Hang with arms fully extended, shoulders pulled slightly down.' },
    { pose: { hip: [24, -206], torso: -90, leg: [96, 128], foot: 20, hand: [28, -304], elbow: -1, head: 4 }, label: 'Finish', cue: 'Pull until your chin clears the bar, leading with your chest.' },
  ],
  draw: (j) => ({ back: [rod([84, 0], [84, -318], 7), rod([84, -318], [28, -304], 6), circ([28, -304], 5, 'eq')], front: [], track: j.C }),
});

def('face-pull', {
  name: 'Face pull', muscles: ['rear', 'back'],
  note: 'Cable at upper-chest height; rope handle.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -94, foot: 0, arm: [-3, -3] }, label: 'Start', cue: 'Arms extended, rope at chest height, ribs down.' },
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -94, foot: 0, arm: [172, -28], uaS: 0.62, faS: 0.95 }, label: 'Finish', cue: 'Pull the rope toward your face, elbows high, rotating your hands apart.' },
  ],
  draw: (j) => ({ back: [...stack(196, -230, -22, 20), rod([176, 0], [176, -250], 7), ...pulley([172, -214])], front: [cableLine([172, -214], j.W), ...handle(j.W)], track: j.W }),
});

// ---- biceps
const curlPose = (fore) => ({ ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [95, fore], head: 0 });
def('db-curl', {
  name: 'Dumbbell biceps curl', muscles: ['biceps'],
  note: 'Palms face forward throughout.',
  frames: [
    { pose: curlPose(88), label: 'Start', cue: 'Arms fully extended at your sides, elbows pinned to your ribs.' },
    { pose: curlPose(-72), label: 'Finish', cue: 'Curl up without swinging; squeeze at the top, then lower fully.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.W }),
});
// seated on a bench with the back supported, feet flat
const seatedCurl = (fore) => ({ hip: [0, -66], torso: -94, ankle: [58, -9], knee: -1, foot: 0, arm: [96, fore], head: 0 });
def('seated-db-curl', {
  name: 'Seated biceps curl', muscles: ['biceps'],
  note: 'Seated with your back supported, so there is no swinging.',
  frames: [
    { pose: seatedCurl(88), label: 'Start', cue: 'Sit tall, arms fully extended at your sides, elbows pinned to your ribs.' },
    { pose: seatedCurl(-72), label: 'Finish', cue: 'Curl up turning your palms toward you; squeeze, then lower fully without leaning back.' },
  ],
  draw: (j) => ({ back: [backPad(j, -94, -16, 135, 21), ...seat(-22, 30, 52)], front: dumbbell(j.W), track: j.W }),
});
def('hammer-curl', {
  name: 'Hammer curl', muscles: ['biceps'],
  note: 'Neutral grip: palms face each other, so the dumbbell is seen side-on.',
  frames: [
    { pose: curlPose(88), label: 'Start', cue: 'Arms extended, palms facing your thighs.' },
    { pose: curlPose(-72), label: 'Finish', cue: 'Curl up keeping palms facing in; elbows stay by your sides.' },
  ],
  draw: (j) => ({ back: [], front: dumbbellSide(j.W), track: j.W }),
});
def('cable-curl', {
  name: 'Cable curl', muscles: ['biceps'],
  note: 'Cable set to the lowest position.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [95, 88] }, label: 'Start', cue: 'Arms extended, handle low, elbows at your sides.' },
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [95, -72] }, label: 'Finish', cue: 'Curl the handle toward your shoulders; keep elbows fixed.' },
  ],
  draw: (j) => ({ back: [...stack(114, -210, -22, 20), rod([96, 0], [96, -40], 7), ...pulley([96, -22])], front: [cableLine([96, -22], j.W), ...handle(j.W)], track: j.W }),
});

// ---- rear delts (front view)
def('reverse-fly', {
  name: 'Reverse fly', view: 'front', muscles: ['rear', 'back'],
  note: 'Chest-supported machine shown from the front.',
  frames: [
    { pose: front([22, -66], { hip: [0, -76], sit: true }), label: 'Start', cue: 'Chest on the pad, arms reaching forward with a soft bend.' },
    { pose: front([88, 76], { hip: [0, -76], sit: true }), label: 'Finish', cue: 'Open your arms out to the sides, leading with the elbows; squeeze the rear shoulders.' },
  ],
  draw: (j) => ({
    back: [...seat(-30, 30), rod([0, -76], [0, -262], 8), line([[0, -204], j.WL], 6, 'eq'), line([[0, -204], j.WR], 6, 'eq'), circ([0, -204], 8, 'eq')],
    front: [circ(j.WL, 7, 'eq'), circ(j.WR, 7, 'eq')], track: j.WL,
  }),
});
def('cable-reverse-fly', {
  name: 'Cable reverse fly', view: 'front', muscles: ['rear', 'back'],
  note: 'Cables set at shoulder height, standing between two stacks.',
  frames: [
    { pose: front([20, -60]), label: 'Start', cue: 'Arms forward, hands close together, soft elbows.' },
    { pose: front([88, 78]), label: 'Finish', cue: 'Sweep the arms out to the sides to shoulder height; squeeze your upper back.' },
  ],
  draw: (j) => ({
    back: [rod([-128, 0], [-128, -230], 7), rod([128, 0], [128, -230], 7), ...pulley([-122, -204]), ...pulley([122, -204]), cableLine([-122, -204], j.WL), cableLine([122, -204], j.WR)],
    front: [circ(j.WL, 5, 'eq'), circ(j.WR, 5, 'eq')], track: j.WL,
  }),
});

// ======================================================================= LEGS
const squatBar = (j) => [j.S[0] - 9, j.S[1] + 5];
const squatArms = { arm: [120, -81], uaS: 0.6, faS: 0.48 };
def('back-squat', {
  name: 'Barbell squat', muscles: ['quads', 'glutes'],
  note: 'Bar rests on your upper back; weight stays over mid-foot.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -86, foot: 0, ...squatArms }, label: 'Start', cue: 'Brace your core, feet about shoulder width, chest up.' },
    { pose: { ankle: [0, -9], leg: [-3, 105], torso: -52, foot: 0, ...squatArms, head: -8 }, label: 'Finish', cue: 'Sit down between your hips to thighs parallel or a depth you control, then drive up.' },
  ],
  draw: (j) => ({ back: [], front: barbell(squatBar(j)), track: squatBar(j) }),
});

const gobletArms = { arm: [75, -75], uaS: 0.75, faS: 0.44 };
def('goblet-squat', {
  name: 'Goblet squat', muscles: ['quads', 'glutes'],
  note: 'Dumbbell or kettlebell held against your chest.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, ...gobletArms }, label: 'Start', cue: 'Hold the weight at your chest, elbows pointing down, feet shoulder width.' },
    { pose: { ankle: [0, -9], leg: [-3, 105], torso: -66, foot: 0, ...gobletArms, head: -8 }, label: 'Finish', cue: 'Squat down keeping elbows inside your knees and your torso upright.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.W }),
});

def('hack-squat', {
  name: 'Hack squat', muscles: ['quads', 'glutes'],
  note: 'Back flat on the pad, feet forward on the platform.',
  frames: [
    { pose: { ankle: [40, -9], leg: [80, 100], torso: -108, foot: 0, arm: [100, 96], uaS: 0.5, faS: 0.4 }, label: 'Start', cue: 'Shoulders under the pads, knees almost straight but not locked.' },
    { pose: { ankle: [40, -9], leg: [8, 108], torso: -108, foot: 0, arm: [100, 96], uaS: 0.5, faS: 0.4 }, label: 'Finish', cue: 'Lower under control until your thighs are about parallel, then drive up.' },
  ],
  draw: (j) => ({
    back: [pad(alongTorso(j.H, -108, -34, 21), alongTorso(j.H, -108, 120, 21), 11), line([[-52, -8], [94, -8]], 8, 'eq'), line([[28, -14], [98, -14]], 6, 'eq'),
      rod(alongTorso(j.H, -108, -34, 21), [alongTorso(j.H, -108, -34, 21)[0] - 30, 0], 6)],
    front: [circ(add(j.S, -108 - 90, 6), 8, 'pad')], track: j.H,
  }),
});

const legPressPose = (d) => {
  const hip = [0, -64];
  return { hip, torso: -128, ankle: add(hip, -35, d), knee: -1, foot: -35 + 90 - 90, arm: [78, 8], uaS: 0.75, faS: 0.75, head: 8 };
};
def('leg-press', {
  name: 'Leg press', muscles: ['quads', 'glutes'],
  note: 'Feet mid-platform, shoulder width apart.',
  frames: [
    { pose: legPressPose(82), label: 'Start', cue: 'Knees bent about 90°, lower back flat against the pad.' },
    { pose: legPressPose(116), label: 'Finish', cue: 'Press through your whole foot; stop just before your knees lock.' },
  ],
  draw: (j) => {
    const c = add(j.A, -35, 12);
    return {
      back: [backPad(j, -128, -14, 120, 21), ...seat(-22, 34, 52),
        line([add(c, 55, -44), add(c, 55, 44)], 13, 'pad'),
        line([add(j.H, -35, 30), add(j.H, -35, 175)], 5, 'eq', { dash: '2 6' })],
      front: [], track: j.A,
    };
  },
});

// hinge
const rdlStart = { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, hand: [8, -118], elbow: 1 };
const rdlEnd = { ankle: [0, -9], leg: [65, 95], torso: -30, foot: 0, hand: [14, -95], elbow: 1, head: -16 };
def('romanian-deadlift', {
  name: 'Romanian deadlift', muscles: ['hamstrings', 'glutes'],
  note: 'Hinge at the hips; the bar slides down your thighs.',
  frames: [
    { pose: rdlStart, label: 'Start', cue: 'Stand tall holding the bar at your thighs, soft knees.' },
    { pose: rdlEnd, label: 'Finish', cue: 'Push your hips back with a flat back until you feel a strong hamstring stretch.' },
  ],
  draw: (j) => ({ back: [], front: barbell(j.W), track: j.H }),
});
def('db-romanian-deadlift', {
  name: 'Dumbbell Romanian deadlift', muscles: ['hamstrings', 'glutes'],
  note: 'Dumbbells travel close to your legs.',
  frames: [
    { pose: rdlStart, label: 'Start', cue: 'Stand tall with dumbbells at your thighs, soft knees.' },
    { pose: rdlEnd, label: 'Finish', cue: 'Hips travel back, back stays flat, dumbbells slide down your legs.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.H }),
});

def('back-extension', {
  name: 'Back extension', muscles: ['hamstrings', 'glutes', 'back'],
  note: '45° bench; stop when your body is in one straight line.',
  frames: [
    { pose: { hip: [0, -102], torso: 62, leg: [-135, -135], foot: -20, arm: [78, 78], uaS: 0.9, head: 14 }, label: 'Start', cue: 'Hinge forward at the hips with a flat back, hips on the pad.' },
    { pose: { hip: [0, -102], torso: 45, leg: [-135, -135], foot: -20, arm: [45, 45], uaS: 0.9, head: 4 }, label: 'Finish', cue: 'Squeeze your glutes to rise until your body forms a straight line. Do not over-arch.' },
  ],
  draw: (j) => {
    const a = add(add(j.H, -135, -6), 135, 24); const b = add(add(j.H, -135, 78), 135, 24);
    return { back: [pad(a, b, 12), rod(add(j.H, -135, 40), [add(j.H, -135, 40)[0] - 4, 0], 6), rod([add(j.A, 0, 10)[0], j.A[1]], [add(j.A, 0, 10)[0], 0], 6), circ(add(j.A, -45, 15), 9, 'pad')], front: [], track: j.C };
  },
});

// machine leg work
def('leg-extension', {
  name: 'Leg extension', muscles: ['quads'],
  note: 'Machine pivot lines up with your knees.',
  frames: [
    { pose: { hip: [0, -70], torso: -96, leg: [3, 92], foot: 0, arm: [90, 40], uaS: 0.6, faS: 0.5 }, label: 'Start', cue: 'Knees bent about 90°, pad on your lower shins, back against the seat.' },
    { pose: { hip: [0, -70], torso: -96, leg: [3, -4], foot: -50, arm: [90, 40], uaS: 0.6, faS: 0.5 }, label: 'Finish', cue: 'Extend your legs fully, pause and squeeze, then lower slowly.' },
  ],
  draw: (j) => ({
    back: [backPad(j, -96, -16, 120, 21), ...seat(-22, 36, 62)],
    front: [circ(add(j.A, 90, -14), 10, 'pad'), line([add(j.A, 90, -14), [j.K[0] - 2, j.K[1] + 12]], 6, 'eq')], track: j.A,
  }),
});

def('leg-curl', {
  name: 'Leg curl (lying)', muscles: ['hamstrings'],
  note: 'Lying face down; hips stay flat on the pad.',
  frames: [
    { pose: { hip: [0, -63], torso: 180, leg: [0, 4], foot: 90, arm: [180, 180], uaS: 0.9, faS: 0.9, head: 0 }, label: 'Start', cue: 'Legs straight, pad just above your heels, hips pressed down.' },
    { pose: { hip: [0, -63], torso: 180, leg: [0, -100], foot: 20, arm: [180, 180], uaS: 0.9, faS: 0.9, head: 0 }, label: 'Finish', cue: 'Curl your heels toward your glutes, pause, then lower slowly.' },
  ],
  draw: (j) => ({
    back: [pad([-98, -44], [46, -44], 10), rod([-90, -39], [-90, 0], 6), rod([36, -39], [36, 0], 6)],
    front: [circ(add(j.A, -90, -10), 9, 'pad'), line([[66, -42], add(j.A, -90, -10)], 5, 'eq'), circ([66, -42], 6, 'eq')], track: j.A,
  }),
});

def('seated-leg-curl', {
  name: 'Seated leg curl', muscles: ['hamstrings'],
  note: 'Thigh pad holds your legs in place.',
  frames: [
    { pose: { hip: [0, -72], torso: -102, leg: [3, 6], foot: -20, arm: [92, 60], uaS: 0.6, faS: 0.5 }, label: 'Start', cue: 'Legs extended, pad just above the ankles, back against the seat.' },
    { pose: { hip: [0, -72], torso: -102, leg: [3, 100], foot: 40, arm: [92, 60], uaS: 0.6, faS: 0.5 }, label: 'Finish', cue: 'Curl your heels down and back, pause, then return slowly.' },
  ],
  draw: (j) => ({
    back: [backPad(j, -102, -16, 125, 21), ...seat(-22, 36, 62)],
    front: [pad([j.K[0] - 24, j.K[1] - 16], [j.K[0] + 4, j.K[1] - 16], 10), circ(add(j.A, 90, -2), 9, 'pad')], track: j.A,
  }),
});

const calfPose = (f) => {
  const B = [26, -16];
  const A = [B[0] - Math.cos(f * Math.PI / 180) * 26, B[1] - Math.sin(f * Math.PI / 180) * 26];
  return { ankle: A, leg: [90, 90], torso: -90, foot: f, arm: [92, 92] };
};
const calfRig = (j) => ({
  back: [line([[-8, -11], [52, -11]], 10, 'eq'), rod([-40, 0], [-40, -262], 8), rod([-40, -262], [j.S[0] - 4, -262], 8)],
  front: [{ k: 'rrect', x: j.S[0] - 1, y: j.S[1] - 7, w: 26, h: 13, r: 6, c: 'pad' }], track: j.A,
});
def('calf-raise', {
  name: 'Calf raise', muscles: ['calves'],
  note: 'Standing calf raise machine, balls of the feet on the platform.',
  frames: [
    { pose: calfPose(-20), label: 'Start', cue: 'Heels lowered below the platform for a full stretch.' },
    { pose: calfPose(55), label: 'Finish', cue: 'Rise as high as you can onto the balls of your feet and pause.' },
  ],
  draw: calfRig,
});

const seatedCalf = (f) => {
  const B = [76, -16];
  const A = [B[0] - Math.cos(f * Math.PI / 180) * 26, B[1] - Math.sin(f * Math.PI / 180) * 26];
  return { ankle: A, leg: [0, 90], torso: -92, foot: f, arm: [92, 40], uaS: 0.6, faS: 0.5 };
};
def('seated-calf-raise', {
  name: 'Seated calf raise', muscles: ['calves'],
  note: 'Knees at about 90° under the pad.',
  frames: [
    { pose: seatedCalf(-20), label: 'Start', cue: 'Heels dropped for a full stretch, pad resting on your lower thighs.' },
    { pose: seatedCalf(55), label: 'Finish', cue: 'Press up onto the balls of your feet, pause, then lower slowly.' },
  ],
  draw: (j) => ({
    back: [line([[50, -11], [110, -11]], 10, 'eq'), ...seat(-26, 30, j.H[1] * -1 - 14)],
    front: [pad([j.K[0] - 20, j.K[1] - 14], [j.K[0] + 8, j.K[1] - 14], 13), rod([j.K[0] - 6, j.K[1] - 14], [j.K[0] - 6, j.K[1] - 54], 6)], track: j.A,
  }),
});

// glute work
const thrustPose = (hip, torso, ankle) => ({ hip, torso, ankle, knee: -1, foot: 0, hand: null, arm: [20, 20], uaS: 1, head: 10 });
def('hip-thrust', {
  name: 'Hip thrust', muscles: ['glutes', 'hamstrings'],
  note: 'Upper back rests on a bench; bar sits across your hips.',
  frames: [
    { pose: thrustPose([40, -30], -152, [108, -9]), label: 'Start', cue: 'Shoulder blades on the bench, hips lowered, feet flat.' },
    { pose: thrustPose([48, -67], 180, [108, -9]), label: 'Finish', cue: 'Drive your hips up until your torso is level, squeeze your glutes, chin tucked.' },
  ],
  draw: (j) => ({
    back: flatBench(-100, -10, 53),
    front: [...barbell(add(j.H, -90 + 0, 16)).slice(0, 1), circ(add(j.H, -90, 16), 6.5, 'plate-in')], track: j.H,
  }),
});

def('machine-hip-thrust', {
  name: 'Machine hip thrust', muscles: ['glutes', 'hamstrings'],
  note: 'Pad sits across your hips.',
  frames: [
    { pose: thrustPose([40, -30], -152, [108, -9]), label: 'Start', cue: 'Back against the bench, hips lowered, pad across your hips.' },
    { pose: thrustPose([48, -67], 180, [108, -9]), label: 'Finish', cue: 'Drive your hips up to full extension and squeeze your glutes.' },
  ],
  draw: (j) => ({
    back: [...flatBench(-100, -10, 53), line([[-6, -24], [30, -60]], 4, 'eq', { dash: '2 6' })],
    front: [circ(add(j.H, -90, 15), 10, 'pad'), line([add(j.H, -90, 15), [j.H[0] - 10, j.H[1] - 70]], 7, 'eq'), circ([j.H[0] - 10, j.H[1] - 70], 6, 'eq')], track: j.H,
  }),
});

def('glute-bridge', {
  name: 'Glute bridge', muscles: ['glutes', 'hamstrings'],
  note: 'Lying on the floor with knees bent.',
  frames: [
    { pose: { hip: [42, -16], torso: 180, ankle: [90, -9], knee: -1, foot: 0, arm: [8, 4], uaS: 1, head: 0 }, label: 'Start', cue: 'Lie on your back, knees bent, feet flat, ribs down.' },
    { pose: { hip: [32, -58], torso: 147, ankle: [90, -9], knee: -1, foot: 0, arm: [8, 4], uaS: 1, head: 0 }, label: 'Finish', cue: 'Drive through your heels to lift your hips; squeeze your glutes at the top.' },
  ],
  draw: (j) => ({ back: [], front: [], track: j.H }),
});

// single-leg work
const bulg = { ankle: [0, -9], knee: -1, foot: 0, ankle2: [-104, -64], knee2: -1, foot2: 165, arm: [92, 92] };
def('bulgarian-split-squat', {
  name: 'Bulgarian split squat', muscles: ['quads', 'glutes'],
  note: 'Rear foot elevated on a bench; log reps per side.',
  frames: [
    { pose: { ...bulg, hip: [-46, -118], torso: -88 }, label: 'Start', cue: 'Front foot planted, rear foot on the bench, torso tall.' },
    { pose: { ...bulg, hip: [-60, -66], torso: -78 }, label: 'Finish', cue: 'Lower straight down until your front thigh is near parallel, then drive up through the front foot.' },
  ],
  draw: (j) => ({ back: flatBench(-140, -76, 52), front: dumbbell(j.W), track: j.H }),
});
const lunge = { ankle: [0, -9], knee: -1, foot: 0, ankle2: [-112, -23], knee2: -1, foot2: 62, arm: [92, 92] };
def('split-squat', {
  name: 'Split squat', muscles: ['quads', 'glutes'],
  note: 'Both feet on the floor in a long stance; log reps per side.',
  frames: [
    { pose: { ...lunge, hip: [-45, -116], torso: -88 }, label: 'Start', cue: 'Long stance, front foot flat, back heel raised, torso tall.' },
    { pose: { ...lunge, hip: [-58, -68], torso: -82 }, label: 'Finish', cue: 'Lower straight down until both knees are about 90°, then press back up.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.H }),
});
def('reverse-lunge', {
  name: 'Reverse lunge', muscles: ['quads', 'glutes'],
  note: 'Step back; log reps per side.',
  frames: [
    { pose: { ankle: [0, -9], leg: [90, 90], torso: -90, foot: 0, arm: [92, 92] }, label: 'Start', cue: 'Stand tall with a dumbbell in each hand, feet hip width.' },
    { pose: { ...lunge, hip: [-60, -68], torso: -84, ankle2: [-122, -23] }, label: 'Finish', cue: 'Step back and lower until both knees are about 90°, then drive through the front foot to stand.' },
  ],
  draw: (j) => ({ back: [], front: dumbbell(j.W), track: j.H }),
});

// ======================================================================= FORM CALLOUTS
// Joint angles (measured from the drawn pose) and straight-line guides on the positions where form matters most.
const callouts = {
  'push-up': (j) => [guide(j.S, j.A), tag((j.S[0] + j.A[0]) / 2 - 14, Math.min(j.S[1], j.C[1]) - 24, 'Straight line')],
  'romanian-deadlift': (j, i) => (i === 1 ? [guide(j.H, add(j.H, Math.atan2(j.C[1] - j.H[1], j.C[0] - j.H[0]) * 180 / Math.PI, 118)), tag(j.C[0] - 10, j.C[1] - 28, 'Flat back')] : []),
  'db-romanian-deadlift': (j, i) => (i === 1 ? [guide(j.H, add(j.H, Math.atan2(j.C[1] - j.H[1], j.C[0] - j.H[0]) * 180 / Math.PI, 118)), tag(j.C[0] - 10, j.C[1] - 28, 'Flat back')] : []),
  'hip-thrust': (j, i) => (i === 1 ? [guide(j.S, j.K), angle(j.K, j.H, j.A, undefined, 20), tag((j.S[0] + j.K[0]) / 2, Math.min(j.S[1], j.H[1]) - 40, 'Straight line')] : []),
  'machine-hip-thrust': (j, i) => (i === 1 ? [guide(j.S, j.K), angle(j.K, j.H, j.A, undefined, 20)] : []),
  'glute-bridge': (j, i) => (i === 1 ? [guide(j.S, j.K), tag((j.S[0] + j.K[0]) / 2, Math.min(j.S[1], j.H[1]) - 24, 'Straight line')] : []),
  'back-extension': (j, i) => (i === 1 ? [guide(j.A, add(j.A, Math.atan2(j.C[1] - j.A[1], j.C[0] - j.A[0]) * 180 / Math.PI, 250))] : []),
  'split-squat': (j, i) => (i === 1 ? [angle(j.K, j.H, j.A, undefined, 20), angle(j.K2, j.H, j.A2, undefined, 20)] : []),
  'reverse-lunge': (j, i) => (i === 1 ? [angle(j.K, j.H, j.A, undefined, 20), angle(j.K2, j.H, j.A2, undefined, 20)] : []),
  'bulgarian-split-squat': (j, i) => (i === 1 ? [angle(j.K, j.H, j.A, undefined, 20)] : []),
  'leg-press': (j, i) => (i === 0 ? [angle(j.K, j.H, j.A, undefined, 20)] : []),
  'leg-extension': (j, i) => (i === 0 ? [angle(j.K, j.H, j.A, undefined, 20)] : []),
  'seated-leg-curl': (j, i) => (i === 1 ? [angle(j.K, j.H, j.A, undefined, 20)] : []),
  'db-kickback': (j, i) => (i === 0 ? [angle(j.E, j.S, j.W, undefined, 18)] : []),
  'triceps-pushdown': (j, i) => (i === 0 ? [angle(j.E, j.S, j.W, undefined, 17)] : []),
  'single-arm-db-row': (j) => [guide(j.H, add(j.H, Math.atan2(j.C[1] - j.H[1], j.C[0] - j.H[0]) * 180 / Math.PI, 118)), tag(j.C[0] + 6, j.C[1] - 26, 'Flat back')],
};
for (const [id, fn] of Object.entries(callouts)) if (SCENES[id]) SCENES[id].ann = fn;
