// Low-poly model kit: parts are coloured per vertex and merged, so a whole street is two or three draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const bend = { value: new THREE.Vector2(0, 0.0007) };
// Everything far away curves down and sideways, which hides the end of the world.
export function curved(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend;
    s.vertexShader = 'uniform vec2 uBend;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      float bz = max(0., -mvPosition.z - 9.);
      mvPosition.xy += vec2(uBend.x, -uBend.y) * bz * bz;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
export const lit = curved(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const glow = curved(new THREE.MeshBasicMaterial({ vertexColors: true }));

// ---------- every piece of text in the world lives in one texture ----------
const S = 2048;
const cv = document.createElement('canvas'); cv.width = cv.height = S;
const cx = cv.getContext('2d');
export const atlas = new THREE.CanvasTexture(cv);
atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
export const sign = curved(new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, transparent: true, alphaTest: 0.4 }));
let px = 4, py = 4, rowH = 0;
const cells = new Map();
export const room = () => `${cells.size} signs, ${Math.round((py + rowH) / S * 100)}%`;
function cell(text, bg, fg, w, h, round) {
  const key = [text, bg, fg, w / h, round].join('|');
  if (cells.has(key)) return cells.get(key);
  const H = 80, W = Math.min(900, Math.round(H * w / h));
  if (px + W + 4 > S) { px = 4; py += rowH + 6; rowH = 0; }
  if (py + H > S) { console.warn('sign atlas is full', text); return cells.values().next().value; }
  cx.save(); cx.translate(px, py);
  if (bg) { cx.fillStyle = bg; cx.beginPath(); cx.roundRect(0, 0, W, H, round ? 26 : 5); cx.fill(); }
  const lines = text.split('\n');
  let size = lines.length > 1 ? 34 : 57;
  const font = () => { cx.font = `${size}px Jua, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`; };
  font();
  while (Math.max(...lines.map((l) => cx.measureText(l).width)) > W - 18 && size > 14) { size -= 2; font(); }
  cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  lines.forEach((l, i) => cx.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.08 + 3));
  cx.restore();
  const r = [(px + 1) / S, 1 - (py + H - 1) / S, (px + W - 1) / S, 1 - (py + 1) / S];
  cells.set(key, r); px += W + 6; rowH = Math.max(rowH, H); atlas.needsUpdate = true;
  return r;
}

const col = new THREE.Color();
export class Kit {
  constructor() { this.l = []; this.g = []; this.t = []; }
  put(geo, c, x, y, z, o = {}) {
    if (geo.index) geo = geo.toNonIndexed();
    if (o.sx || o.sy || o.sz) geo.scale(o.sx || 1, o.sy || 1, o.sz || 1);
    if (o.rx) geo.rotateX(o.rx);
    if (o.rz) geo.rotateZ(o.rz);
    if (o.ry) geo.rotateY(o.ry);
    geo.translate(x, y, z);
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    col.set(c);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (o.glow ? this.g : o.sign ? this.t : this.l).push(geo);
    return this;
  }
  // y is the bottom of a box or cylinder, the middle of a ball.
  box(w, h, d, x, y, z, c, o = {}) { return this.put(o.r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, o); }
  cyl(r1, r2, h, x, y, z, c, o = {}) { return this.put(new THREE.CylinderGeometry(r1, r2, h, o.n || 14), c, x, y + h / 2, z, o); }
  ball(r, x, y, z, c, o = {}) { return this.put(new THREE.SphereGeometry(r, o.n || 14, o.m || 10), c, x, y, z, o); }
  cone(r, h, x, y, z, c, o = {}) { return this.put(new THREE.ConeGeometry(r, h, o.n || 12), c, x, y + h / 2, z, o); }
  torus(r, t, x, y, z, c, o = {}) { return this.put(new THREE.TorusGeometry(r, t, 8, o.n || 20, o.arc || Math.PI * 2), c, x, y, z, o); }
  text(s, w, h, x, y, z, o = {}) {
    const geo = new THREE.PlaneGeometry(w, h).toNonIndexed(), uv = geo.attributes.uv;
    const [u0, v0, u1, v1] = cell(s, 'bg' in o ? o.bg : '#ffffff', o.fg || '#1c1c1e', w, h, o.round);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return this.put(geo, '#ffffff', x, y, z, { ...o, sign: true });
  }
  build(shadow) {
    const G = new THREE.Group();
    for (const [list, mat] of [[this.l, lit], [this.g, glow], [this.t, sign]]) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = !!shadow && mat === lit; m.receiveShadow = mat === lit; m.frustumCulled = false;
      G.add(m);
    }
    return G;
  }
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
