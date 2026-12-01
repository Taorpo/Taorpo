// Pure geometry for the exercise illustrations (no DOM, unit-testable).
// Scene coordinates: x to the right, y DOWN, floor at y = 0 (so "up" is negative y).
// Angles are absolute screen degrees: 0 = right, 90 = down, 180 = left, -90 = up.
// The side-view figure faces RIGHT.

const D = Math.PI / 180;

export const LEN = { torso: 78, head: 30, headR: 15, ua: 44, fa: 40, th: 62, sh: 58, foot: 26, ankleH: 9 };

export const vec = (a, l) => [Math.cos(a * D) * l, Math.sin(a * D) * l];
export const add = (p, a, l) => { const v = vec(a, l); return [p[0] + v[0], p[1] + v[1]]; };
const sub = (p, a, l) => { const v = vec(a, l); return [p[0] - v[0], p[1] - v[1]]; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Two-bone inverse kinematics. side = -1 bends the joint counter-clockwise on screen
// (a knee that points forward when the leg hangs down; a knee that rises when lying).
export function ik(P, T, a, b, side) {
  const dx = T[0] - P[0]; const dy = T[1] - P[1];
  const d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const ang = base + side * A;
  const J = [P[0] + Math.cos(ang) * a, P[1] + Math.sin(ang) * a];
  const ex = T[0] - J[0]; const ey = T[1] - J[1]; const el = Math.hypot(ex, ey) || 1;
  return [J, [J[0] + (ex / el) * b, J[1] + (ey / el) * b]];
}

// Side view. Pose fields:
//   hip:[x,y]            or  ankle:[x,y] with leg:[thighAngle, shinAngle] (hip is derived)
//   torso: angle hip->shoulder          head: extra tilt of the head (deg)
//   arm:[upper, fore]  uaS/faS: foreshortening for limbs pointing toward the viewer
//   hand:[x,y] + elbow:±1  (IK alternative to arm angles)
//   leg:[thigh, shin]  or  ankle target + knee:±1 (IK), foot: ankle->toe angle
//   leg2:[thigh, shin] foot2  and  arm2 for an independent far limb
export function solveSide(p) {
  const L = LEN;
  const j = {};
  const foot = p.foot ?? 0;
  let H = p.hip; let K; let A;
  if (p.leg && !H) {
    A = p.ankle;
    K = sub(A, p.leg[1], L.sh);
    H = sub(K, p.leg[0], L.th);
  } else if (p.leg) {
    K = add(H, p.leg[0], L.th); A = add(K, p.leg[1], L.sh);
  } else {
    [K, A] = ik(H, p.ankle, L.th, L.sh, p.knee ?? -1);
  }
  j.H = H; j.K = K; j.A = A;
  j.T = add(A, foot, L.foot);
  j.S = add(H, p.torso, L.torso);
  j.M = mix(H, j.S, 0.45);
  j.C = add(j.S, p.torso + (p.head ?? 0), L.head);
  if (p.hand) {
    const [E, W] = ik(j.S, p.hand, L.ua * (p.uaS ?? 1), L.fa * (p.faS ?? 1), p.elbow ?? 1);
    j.E = E; j.W = W;
  } else {
    j.E = add(j.S, p.arm[0], L.ua * (p.uaS ?? 1));
    j.W = add(j.E, p.arm[1], L.fa * (p.faS ?? 1));
  }
  // far (second) limbs: independent when given, otherwise a faint copy nudged back for depth
  const fo = p.far ?? [5, -3];
  if (p.ankle2) {
    [j.K2, j.A2] = ik(H, p.ankle2, L.th, L.sh, p.knee2 ?? 1);
    j.T2 = add(j.A2, p.foot2 ?? foot, L.foot);
  } else if (p.leg2) {
    j.K2 = add(H, p.leg2[0], L.th); j.A2 = add(j.K2, p.leg2[1], L.sh);
    j.T2 = add(j.A2, p.foot2 ?? foot, L.foot);
  } else {
    j.K2 = [K[0] + fo[0], K[1] + fo[1]]; j.A2 = [A[0] + fo[0], A[1] + fo[1]]; j.T2 = [j.T[0] + fo[0], j.T[1] + fo[1]];
  }
  if (p.arm2) {
    j.E2 = add(j.S, p.arm2[0], L.ua * (p.uaS2 ?? p.uaS ?? 1));
    j.W2 = add(j.E2, p.arm2[1], L.fa * (p.faS2 ?? p.faS ?? 1));
  } else {
    j.E2 = [j.E[0] + fo[0], j.E[1] + fo[1]]; j.W2 = [j.W[0] + fo[0], j.W[1] + fo[1]];
  }
  return j;
}

export const FRONT = { torso: 78, shoulder: 24, hip: 13, head: 30, ua: 44, fa: 40, th: 62, sh: 58 };

// Front view (figure faces the viewer, mirror-symmetric unless arm2 is given).
//   hip:[x,y]   arm:[upper, fore] = angles from straight down, positive = away from the midline
//   spread: foot spread (deg from vertical)   sit:true draws the legs bent forward-down for a seated figure
export function solveFront(p) {
  const F = FRONT;
  const j = {};
  const H = p.hip;
  j.H = H;
  j.S = [H[0], H[1] - F.torso];
  j.C = [H[0], H[1] - F.torso - F.head];
  j.SL = [H[0] - F.shoulder, j.S[1] + 4]; j.SR = [H[0] + F.shoulder, j.S[1] + 4];
  j.HL = [H[0] - F.hip, H[1]]; j.HR = [H[0] + F.hip, H[1]];
  const arm = (sh, sgn, a) => {
    const ua = a[0] * D; const fa = a[1] * D;
    const E = [sh[0] + sgn * Math.sin(ua) * F.ua * (p.uaS ?? 1), sh[1] + Math.cos(ua) * F.ua * (p.uaS ?? 1)];
    const W = [E[0] + sgn * Math.sin(fa) * F.fa, E[1] + Math.cos(fa) * F.fa];
    return [E, W];
  };
  [j.EL, j.WL] = arm(j.SL, -1, p.arm);
  [j.ER, j.WR] = arm(j.SR, 1, p.arm2 ?? p.arm);
  const sp = (p.spread ?? 4) * D;
  if (p.sit) {
    j.KL = [j.HL[0] - 4, H[1] + 6]; j.KR = [j.HR[0] + 4, H[1] + 6];
    j.AL = [j.KL[0] - 2, H[1] + 64]; j.AR = [j.KR[0] + 2, H[1] + 64];
  } else {
    j.KL = [j.HL[0] - Math.sin(sp) * F.th, j.HL[1] + Math.cos(sp) * F.th];
    j.KR = [j.HR[0] + Math.sin(sp) * F.th, j.HR[1] + Math.cos(sp) * F.th];
    j.AL = [j.KL[0] - Math.sin(sp) * F.sh, j.KL[1] + Math.cos(sp) * F.sh];
    j.AR = [j.KR[0] + Math.sin(sp) * F.sh, j.KR[1] + Math.cos(sp) * F.sh];
  }
  return j;
}
