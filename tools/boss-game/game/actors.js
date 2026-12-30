// The runner, the boss and the coworkers. All of them share one rig so one set of animations drives everybody.
import * as THREE from 'three';
import { Kit } from './kit.js';

export const SKINS = [
  { id: 'intern', name: '신입사원', price: 0, skin: '#ffd2ae', hair: '#3a2a22', top: '#ffffff', pants: '#2f4b7c', tie: '#2f7bff', shoe: '#ffffff', bag: '#ff7a3d', style: 'short' },
  { id: 'manager', name: '김대리', price: 60, skin: '#ffd9ba', hair: '#6b3a1f', top: '#ffd447', pants: '#3b3f4a', shoe: '#ff5a5f', bag: '#7c5cff', style: 'pony' },
  { id: 'gym', name: '헬창 과장', price: 150, skin: '#e8a877', hair: '#1d1d22', top: '#e83f4b', pants: '#1f2937', shoe: '#b7ff3c', style: 'band', band: '#ffffff', bare: true },
  { id: 'cat', name: '냥사원', price: 300, skin: '#ffb75e', hair: '#ffb75e', top: '#ffffff', pants: '#28406b', tie: '#e83f4b', shoe: '#ffb75e', style: 'cat', tail: true },
  { id: 'bear', name: '곰인턴', price: 500, skin: '#9a6b45', hair: '#9a6b45', top: '#3ec6a8', pants: '#5a4634', shoe: '#6e4b30', bag: '#ffd447', style: 'bear' },
  { id: 'robot', name: '야근로봇', price: 900, skin: '#c9d3de', hair: '#8b99a9', top: '#5f7185', pants: '#3e4c5c', shoe: '#22e0ff', style: 'robot' },
];
const BOSS = { skin: '#f3bd95', hair: '#2d2a28', top: '#47536b', pants: '#333c4f', tie: '#e02d2d', shoe: '#1b1b1f', style: 'boss' };

function head(o) {
  const k = new Kit(), s = o.style;
  if (s === 'robot') {
    k.box(0.72, 0.6, 0.6, 0, 0.02, 0, o.skin, { r: 0.12 }).box(0.56, 0.26, 0.06, 0, 0.2, -0.3, '#10222e', { r: 0.03 });
    k.ball(0.06, -0.14, 0.33, -0.34, '#22e0ff', { glow: true }).ball(0.06, 0.14, 0.33, -0.34, '#22e0ff', { glow: true });
    k.cyl(0.02, 0.02, 0.2, 0, 0.62, 0, o.hair).ball(0.07, 0, 0.86, 0, '#ff5a5f', { glow: true }).box(0.1, 0.24, 0.24, -0.4, 0.2, 0, o.hair, { r: 0.04 }).box(0.1, 0.24, 0.24, 0.4, 0.2, 0, o.hair, { r: 0.04 });
    return k;
  }
  k.ball(0.37, 0, 0.32, 0, o.skin, { sy: 0.96, n: 22, m: 16 });
  const eye = (x) => k.ball(0.055, x, 0.33, -0.34, '#1c1c1e', { sy: 1.35 }).ball(0.018, x + 0.018, 0.36, -0.392, '#ffffff', { glow: true });
  if (s === 'boss') {
    // Bald on top, hair round the sides, and very angry.
    k.torus(0.3, 0.12, 0, 0.27, 0.03, o.hair, { rx: Math.PI / 2, arc: Math.PI }).ball(0.12, -0.3, 0.29, 0.03, o.hair).ball(0.12, 0.3, 0.29, 0.03, o.hair); [-0.12, 0, 0.12].forEach((x) => k.box(0.025, 0.03, 0.36, x, 0.665, 0.02, o.hair, { r: 0.01 }));
    [-1, 1].forEach((d) => {
      k.ball(0.1, d * 0.14, 0.36, -0.31, '#ffffff').ball(0.05, d * 0.13, 0.35, -0.4, '#1c1c1e');
      k.box(0.2, 0.06, 0.06, d * 0.15, 0.46, -0.37, o.hair, { rz: d * 0.45 }).ball(0.09, d * 0.37, 0.3, 0, o.skin);
    });
    k.ball(0.075, 0, 0.27, -0.4, '#e79c74').box(0.24, 0.1, 0.06, 0, 0.1, -0.33, '#7a1f1f', { r: 0.03 }).box(0.2, 0.03, 0.07, 0, 0.17, -0.335, '#ffffff');
    k.box(0.26, 0.05, 0.05, 0, 0.215, -0.36, o.hair, { r: 0.02 });
    return k;
  }
  eye(-0.13); eye(0.13);
  if (s === 'cat' || s === 'bear') {
    const light = s === 'cat' ? '#fff3df' : '#d9b48c';
    k.ball(0.16, 0, 0.2, -0.28, light, { sy: 0.75 }).ball(0.045, 0, 0.26, -0.43, '#3a2a22');
    [-1, 1].forEach((d) => {
      if (s === 'cat') k.cone(0.14, 0.26, d * 0.22, 0.56, 0, o.skin, { rz: -d * 0.3, n: 4 }).cone(0.07, 0.15, d * 0.225, 0.58, -0.07, '#ff9aa8', { rz: -d * 0.3, n: 4 });
      else k.ball(0.13, d * 0.27, 0.6, 0, o.skin).ball(0.07, d * 0.27, 0.6, -0.09, light);
    });
    if (s === 'cat') [-0.16, 0, 0.16].forEach((x) => k.box(0.06, 0.04, 0.3, x, 0.63, 0.02, '#d9822b', { r: 0.02 }));
    return k;
  }
  k.ball(0.08, -0.36, 0.28, 0, o.skin).ball(0.08, 0.36, 0.28, 0, o.skin).ball(0.04, 0, 0.25, -0.375, '#f0a986');
  k.ball(0.04, -0.21, 0.21, -0.3, '#ff9d8c').ball(0.04, 0.21, 0.21, -0.3, '#ff9d8c');
  k.put(new THREE.SphereGeometry(0.405, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), o.hair, 0, 0.34, 0.03, { rx: 0.32 });
  k.ball(0.16, -0.13, 0.62, -0.2, o.hair, { sy: 0.55 }).ball(0.17, 0.12, 0.63, -0.19, o.hair, { sy: 0.6 });
  if (s === 'pony') k.ball(0.1, 0, 0.5, 0.4, '#ff5a8a').ball(0.15, 0, 0.36, 0.5, o.hair, { sy: 1.5 }).ball(0.1, 0, 0.12, 0.54, o.hair, { sy: 1.4 });
  else k.ball(0.09, 0.02, 0.74, 0.05, o.hair, { sy: 1.2 });
  if (s === 'band') k.torus(0.385, 0.045, 0, 0.45, 0, o.band, { rx: Math.PI / 2 });
  return k;
}

export function person(o) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const big = o.style === 'boss' ? 1.25 : o.bare ? 1.15 : 1;
  const part = (parent, kit, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); if (kit) g.add(kit.build(true)); parent.add(g); return g; };
  const hips = part(body, new Kit().box(0.44 * big, 0.22, 0.32 * big, 0, -0.1, 0, o.pants, { r: 0.09 }), 0, 0.74, 0);
  const t = new Kit().box(0.52 * big, 0.56, 0.34 * big, 0, 0.02, 0, o.top, { r: 0.14 });
  if (o.style === 'boss') t.ball(0.29, 0, 0.2, -0.09, '#ffffff', { sy: 0.95 }).box(0.17, 0.5, 0.44, -0.24, 0.05, -0.02, o.top, { r: 0.07 }).box(0.17, 0.5, 0.44, 0.24, 0.05, -0.02, o.top, { r: 0.07 });
  if (o.tie) t.box(0.1, 0.09, 0.05, 0, 0.47, -0.19 * big, o.tie, { r: 0.02 }).box(0.13, 0.36, 0.04, 0, 0.12, o.style === 'boss' ? -0.38 : -0.19, o.tie, { r: 0.02 });
  if (o.bag) t.box(0.44, 0.48, 0.22, 0, 0.06, 0.27, o.bag, { r: 0.1 }).box(0.3, 0.17, 0.07, 0, 0.11, 0.39, o.bag, { r: 0.03 }).box(0.3, 0.025, 0.08, 0, 0.27, 0.39, '#ffffff').box(0.07, 0.44, 0.04, -0.17, 0.11, -0.18, o.bag).box(0.07, 0.44, 0.04, 0.17, 0.11, -0.18, o.bag);
  if (o.style === 'robot') t.box(0.26, 0.2, 0.03, 0, 0.24, -0.18, '#10222e', { r: 0.01 }).ball(0.04, -0.06, 0.34, -0.2, '#ff5a5f', { glow: true }).ball(0.04, 0.06, 0.34, -0.2, '#b7ff3c', { glow: true });
  const torso = part(hips, t, 0, 0.1, 0);
  if (o.tail) torso.tail = part(torso, new Kit().ball(0.08, 0, 0, 0.05, o.skin).cyl(0.055, 0.07, 0.5, 0, 0, 0.24, o.skin, { rx: 0.9 }).ball(0.075, 0, 0.42, 0.44, '#fff3df'), 0, 0.02, 0.14);
  const hd = part(torso, head(o), 0, 0.58, 0);
  const sleeve = o.bare ? o.skin : o.top;
  const arm = (d) => {
    const up = part(torso, new Kit().box(0.17 * big, 0.32, 0.17 * big, 0, -0.28, 0, sleeve, { r: 0.08 }), d * 0.34 * big, 0.5, 0);
    up.low = part(up, new Kit().box(0.14 * big, 0.28, 0.14 * big, 0, -0.26, 0, o.style === 'boss' || o.style === 'robot' ? o.top : o.skin, { r: 0.065 }).ball(0.095 * big, 0, -0.3, 0, o.skin), 0, -0.25, 0);
    return up;
  };
  const leg = (d) => {
    const up = part(hips, new Kit().box(0.2 * big, 0.38, 0.22 * big, 0, -0.34, 0, o.pants, { r: 0.08 }), d * 0.13 * big, -0.02, 0);
    up.low = part(up, new Kit().box(0.17 * big, 0.34, 0.18 * big, 0, -0.32, 0, o.pants, { r: 0.07 }).box(0.2 * big, 0.14, 0.36 * big, 0, -0.42, -0.06, o.shoe, { r: 0.06 }), 0, -0.3, 0);
    return up;
  };
  Object.assign(root, { body, hips, torso, head: hd, aL: arm(-1), aR: arm(1), lL: leg(-1), lR: leg(1) });
  return root;
}
export const boss = () => { const b = person(BOSS); b.scale.setScalar(1.2); return b; };

const mix = (a, b, k) => a + (b - a) * k;
// pose: run | jump | slide | idle | chase | cheer | fall. `p` is the stride phase, `k` how fast to blend into the pose.
export function animate(a, pose, p, k = 1) {
  const s = Math.sin(p), c = Math.cos(p);
  let q = { hy: 0.74, tx: 0.16, ty: 0, by: 0, bx: 0, hx: 0, aL: 0, aR: 0, eL: 1.5, eR: 1.5, lL: 0, lR: 0, kL: 0, kR: 0, spread: 0.12 };
  if (pose === 'run' || pose === 'chase') {
    q.lL = s * 1.05; q.lR = -s * 1.05; q.kL = -Math.max(0, -c) * 1.6 - 0.15; q.kR = -Math.max(0, c) * 1.6 - 0.15;
    q.aL = -s * 1.1; q.aR = s * 1.1; q.hy = 0.74 + Math.abs(c) * 0.1; q.ty = s * 0.16; q.hx = -0.08;
    if (pose === 'chase') { q.aL = 1.4 + s * 0.35; q.aR = 1.4 - s * 0.35; q.eL = q.eR = 0.35; q.tx = 0.24; q.spread = 0.25; }
  } else if (pose === 'jump') { q.lL = 1.1; q.lR = -0.5; q.kL = -1.5; q.kR = -0.9; q.aL = 2.6; q.aR = 2.2; q.eL = q.eR = 0.4; q.tx = 0.05; q.spread = 0.35; }
  else if (pose === 'slide') { q.hy = 0.3; q.bx = 1.15; q.tx = -0.55; q.lL = 0.35; q.lR = 0.1; q.kL = -0.5; q.kR = -0.1; q.aL = -0.7; q.aR = -0.5; q.eL = q.eR = 0.3; q.hx = -0.35; }
  else if (pose === 'cheer') { q.aL = 2.7 + s * 0.25; q.aR = 2.7 - s * 0.25; q.eL = q.eR = 0.3; q.tx = 0; q.hy = 0.74 + Math.abs(s) * 0.12; q.spread = 0.3; }
  else if (pose === 'fall') { q.hy = 0.28; q.bx = 1.35; q.aL = 2.6; q.aR = 2.6; q.eL = q.eR = 0.3; q.lL = -0.2; q.lR = 0.1; q.kL = -0.5; q.tx = 0; q.hx = 0.3; }
  else { q.tx = 0; q.eL = q.eR = 0.25; q.aL = s * 0.08; q.aR = -s * 0.08; q.torsoS = 1 + s * 0.012; q.hx = c * 0.03; }
  if (pose === 'slide') q.bx = 1.15;
  a.hips.position.y = mix(a.hips.position.y, q.hy, k);
  a.hips.rotation.x = mix(a.hips.rotation.x, pose === 'fall' ? -q.bx : q.bx, k);
  a.torso.rotation.set(mix(a.torso.rotation.x, -q.tx, k), mix(a.torso.rotation.y, q.ty, k), 0);
  a.head.rotation.x = mix(a.head.rotation.x, q.hx + (pose === 'run' ? 0.12 : 0), k);
  for (const [n, sw, el, d] of [['aL', q.aL, q.eL, -1], ['aR', q.aR, q.eR, 1]]) {
    a[n].rotation.x = mix(a[n].rotation.x, sw, k); a[n].rotation.z = mix(a[n].rotation.z, d * q.spread, k); a[n].low.rotation.x = mix(a[n].low.rotation.x, el, k);
  }
  for (const [n, sw, kn] of [['lL', q.lL, q.kL], ['lR', q.lR, q.kR]]) { a[n].rotation.x = mix(a[n].rotation.x, sw, k); a[n].low.rotation.x = mix(a[n].low.rotation.x, kn, k); }
  if (a.torso.tail) { a.torso.tail.rotation.y = Math.sin(p * 0.5) * 0.5; a.torso.tail.rotation.x = -0.4 + c * 0.12; }
}
