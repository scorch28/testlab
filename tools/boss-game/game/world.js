// Six stages, one per working day, plus everything that stands in the way.
import * as THREE from 'three';
import { Kit, rng } from './kit.js';

export const LANE = 2.2, CHUNK = 40, DAY = 400;
export const DAYS = ['월', '화', '수', '목', '금', '토'];
// sky top, sky bottom (also the fog), sun colour and strength, ambient sky/ground and strength
export const LOOK = [
  { top: '#bcd9f2', low: '#e6eef6', sun: '#fff4e0', s: 1.7, sky: '#ffffff', gnd: '#b9b2c8', a: 2.0, near: 45, far: 120 },
  { top: '#3f9df0', low: '#cdeeff', sun: '#fff1cf', s: 2.7, sky: '#dff1ff', gnd: '#a59a86', a: 1.7, near: 55, far: 150 },
  { top: '#1f3a4a', low: '#8fb9c4', sun: '#f2ffff', s: 1.5, sky: '#e9ffff', gnd: '#7f8fa0', a: 2.0, near: 40, far: 115 },
  { top: '#5b4b9e', low: '#ffb27a', sun: '#ffb066', s: 2.6, sky: '#ffd9c9', gnd: '#7d5f8f', a: 1.6, near: 60, far: 160 },
  { top: '#0b0b2a', low: '#3b1d63', sun: '#a9b4ff', s: 1.3, sky: '#a58bff', gnd: '#5a2f6e', a: 1.8, near: 45, far: 130 },
  { top: '#1fa9f0', low: '#c9f6ff', sun: '#fff3c4', s: 2.9, sky: '#eaffff', gnd: '#d8c08a', a: 1.8, near: 65, far: 170 },
];
const L = CHUNK, P = Math.PI;
const pick = (r, a) => a[Math.floor(r() * a.length)];
const lanes = (k, c, w = 0.09) => [-1.1, 1.1].forEach((x) => { for (let z = 1; z < L; z += 4) k.box(w, 0.012, 2.2, x, 0, -z - 1.1, c); });
const ground = (k, w, c, y = -0.1) => k.box(w, 0.1, L, 0, y, -L / 2, c);

function tree(k, r, x, z, s = 1, c = ['#46b36b', '#3b9e5c', '#6cc56f']) {
  k.cyl(0.13 * s, 0.19 * s, 1.5 * s, x, 0, z, '#7b5136', { n: 7 });
  for (let i = 0; i < 4; i++) k.ball((0.85 - i * 0.1) * s, x + (r() - 0.5) * 0.9 * s, (2 + i * 0.42) * s, z + (r() - 0.5) * 0.9 * s, pick(r, c), { n: 9, m: 7 });
}
function lamp(k, d, z, c = '#fff2b8') { const x = d * 4.5; k.cyl(0.06, 0.09, 4.2, x, 0, z, '#4b5563', { n: 8 }).box(1.1, 0.09, 0.12, x - d * 0.5, 4.15, z, '#4b5563').box(0.6, 0.07, 0.22, x - d * 0.8, 4.07, z, c, { glow: true }); }
function car(k, x, z, c, o = {}) {
  k.box(1.75, 0.55, 3.7, x, 0.3, z, c, { r: 0.22 }).box(1.5, 0.55, 1.95, x, 0.78, z + 0.15, '#26384d', { r: 0.2 }).box(1.42, 0.1, 1.6, x, 1.29, z + 0.15, c, { r: 0.05 });
  [-1, 1].forEach((a) => { [-1.15, 1.15].forEach((b) => k.cyl(0.34, 0.34, 0.24, x + a * 0.78, 0.22, z + b, '#1b1d22', { rz: P / 2, n: 14 }).cyl(0.16, 0.16, 0.26, x + a * 0.78, 0.21, z + b, '#cfd6de', { rz: P / 2, n: 10 })); k.box(0.34, 0.16, 0.06, x + a * 0.58, 0.55, z + 1.84, '#fff7c9', { glow: true }).box(0.34, 0.14, 0.06, x + a * 0.58, 0.55, z - 1.84, '#ff4b4b', { glow: true }); });
  k.box(1.1, 0.12, 0.06, x, 0.36, z + 1.86, '#1b1d22');
  if (o.taxi) k.text('퇴근택시', 0.8, 0.26, x, 1.53, z + 0.3, { bg: '#fff4b0' }).box(0.84, 0.28, 0.24, x, 1.38, z + 0.16, '#ff9f1c', { r: 0.05 });
}
const SHOPS = ['퇴근김밥', '월급날치킨', '눈물의 커피', '칼퇴부동산', '야근약국', '점심뭐먹지', '사표문구', '연차여행사', '꿀잠이불', '로또 또 꽝', '월요병의원', '법카한우', '소확행꽃집', '1차만 호프', '막차분식', '통장은텅장'];
function building(k, r, d, z, w, night) {
  const h = 7 + Math.floor(r() * 5) * 2.2, depth = 5, x = d * (7.2 + depth / 2);
  const c = night ? pick(r, ['#2b2350', '#3a2a63', '#26305c', '#442552']) : pick(r, ['#ff9f80', '#ffd37a', '#8fd6c1', '#a9c4f5', '#f5b5cf', '#f3efe6', '#c7b3ee']);
  k.box(depth, h, w - 0.3, x, 0, z, c).box(depth + 0.3, 0.3, w, x, h, z, night ? '#1b163a' : '#ffffff');
  if (r() < 0.6) k.cyl(0.6, 0.6, 1.1, x, h + 0.3, z, night ? '#4a3d7a' : '#d9dee6', { n: 10 });
  const fx = d * 7.18;
  for (let y = 4.1; y < h - 1; y += 2.2) for (let a = -w / 2 + 1.1; a < w / 2 - 0.6; a += 1.5) {
    const on = night ? r() < 0.55 : r() < 0.15;
    k.box(0.08, 1.15, 0.9, fx, y, z + a, night ? (on ? pick(r, ['#ffe08a', '#ffd0f0', '#9ee7ff']) : '#17142f') : '#5fa3cf', { glow: on && night });
    if (!night) k.box(0.1, 0.1, 1.0, fx, y - 0.1, z + a, '#ffffff');
  }
  // shop front: window, awning, sign
  const no = Math.floor(r() * SHOPS.length), name = SHOPS[no], s = ['#ff5a5f', '#2fae7a', '#3f7cf0', '#ff9f1c', '#8b5cf6', '#e83f8b'][no % 6], neon = ['#ff6fd8', '#5ff2ff', '#fff27a', '#8dff9a'][no % 4];
  k.box(0.1, 2.1, w - 1.2, fx, 0.25, z, night ? '#ffe6b0' : '#bfe6f5', { glow: night }).box(0.14, 2.2, 0.12, fx, 0.2, z, '#ffffff');
  for (let a = 0; a < 6; a++) k.box(1.1, 0.1, (w - 0.8) / 6, d * 6.75, 2.35, z - (w - 0.8) / 2 + (a + 0.5) * (w - 0.8) / 6, a % 2 ? '#ffffff' : s, { rz: d * 0.28 });
  const sw = Math.min(w - 0.7, 3.9);
  k.box(0.14, 1.0, sw + 0.2, d * 7.12, 2.72, z, night ? '#120e28' : '#ffffff').text(name, sw, 0.86, d * 7.02, 3.22, z, { ry: -d * P / 2, bg: night ? '#120e28' : s, fg: night ? neon : '#ffffff' });
  // a sign that sticks out and faces the runner
  if (r() < 0.75) k.box(1.3, 1.3, 0.16, d * 6.4, 4.2, z + w * 0.3, night ? '#120e28' : '#ffffff', { r: 0.06 }).text((name.includes(' ') ? name.replace(' ', '\n') : `${name.slice(0, Math.ceil(name.length / 2))}\n${name.slice(Math.ceil(name.length / 2))}`), 1.16, 1.16, d * 6.4, 4.85, z + w * 0.3 + 0.09, { bg: night ? '#120e28' : s, fg: night ? neon : '#ffffff' });
}

const STAGE = [
  // Monday: the office
  (k, r, v) => {
    ground(k, 15, '#8e9ab3'); k.box(6.8, 0.012, L, 0, 0, -L / 2, '#6f7fa3'); lanes(k, '#93a3c6');
    [-3.45, 3.45].forEach((x) => k.box(0.12, 0.03, L, x, 0, -L / 2, '#f4c64e'));
    [-1, 1].forEach((d) => {
      k.box(0.3, 1.0, L, d * 7.4, 0, -L / 2, '#e9e4da').box(0.3, 1.1, L, d * 7.4, 5.4, -L / 2, '#e9e4da');
      for (let z = 0; z < L; z += 5) {
        k.box(0.4, 7, 0.4, d * 7.3, 0, -z, '#cfc8ba');
        k.box(0.1, 4.4, 4.6, d * 7.5, 1.0, -z - 2.5, '#a9dcf7', { glow: true });
        for (let j = 0; j < 3; j++) { const h = 0.8 + r() * 2.4; k.box(0.06, h, 1.1, d * 7.42, 1.0, -z - 1 - j * 1.5, pick(r, ['#7fb6d9', '#8fc3e3', '#6ea7cd']), { glow: true }); }
      }
      for (let z = 3; z < L - 1; z += 4.6) {
        const x = d * 5.4;
        if ((Math.round(z / 4.6) + v) % 4 === 3) {
          const what = Math.floor(r() * 3);
          if (what === 0) k.box(0.8, 1.1, 0.7, x, 0, -z, '#e8edf3', { r: 0.08 }).cyl(0.3, 0.3, 0.6, x, 1.1, -z, '#7cc7f5').text('탕비실', 0.6, 0.22, x, 0.8, -z + 0.37, { bg: '#2f7bff', fg: '#fff' });
          else if (what === 1) { k.cyl(0.34, 0.26, 0.6, x, 0, -z, '#e07a4b'); for (let i = 0; i < 7; i++) k.ball(0.42, x + (r() - 0.5) * 0.8, 1 + r() * 1.1, -z + (r() - 0.5) * 0.8, pick(r, ['#2f9e5f', '#46b36b', '#267f4c']), { sy: 1.5, n: 7, m: 5 }); }
          else k.box(1.5, 1.5, 0.9, x, 0, -z, '#dfe5ec', { r: 0.08 }).box(1.3, 0.2, 0.7, x, 1.5, -z, '#4b5666', { r: 0.05 }).box(0.4, 0.16, 0.05, x + 0.35, 1.2, -z + 0.46, '#69f0ae', { glow: true }).text('고장', 0.6, 0.3, x - 0.3, 0.9, -z + 0.47, { bg: '#fff27a' });
          continue;
        }
        k.box(2.1, 0.1, 1.5, x, 0.95, -z, '#f3e3c8', { r: 0.04 }).box(0.1, 0.95, 1.3, x - 0.9, 0, -z, '#c4cbd6').box(0.1, 0.95, 1.3, x + 0.9, 0, -z, '#c4cbd6');
        k.box(2.2, 1.55, 0.09, x, 0, -z - 0.8, pick(r, ['#7f93b8', '#8fb39f', '#c79a8b']));
        k.box(0.95, 0.6, 0.07, x, 1.22, -z - 0.45, '#22262f', { r: 0.03 }).box(0.85, 0.5, 0.02, x, 1.27, -z - 0.405, pick(r, ['#6fd3ff', '#8dffb0', '#ffffff', '#ffd76f']), { glow: true }).box(0.12, 0.2, 0.12, x, 1.04, -z - 0.45, '#22262f');
        k.box(0.8, 0.04, 0.26, x, 1.05, -z + 0.05, '#ffffff').cyl(0.08, 0.07, 0.17, x + 0.7, 1.05, -z, pick(r, ['#ff5a5f', '#ffffff', '#ffd447']), { n: 9 });
        for (let i = 0, n = 1 + Math.floor(r() * 5); i < n; i++) k.box(0.42, 0.055, 0.32, x - 0.72, 1.05 + i * 0.058, -z + 0.2, i % 2 ? '#ffffff' : '#e7ecf3', { ry: (r() - 0.5) * 0.5 });
        k.cyl(0.05, 0.05, 0.5, x, 0.1, -z + 1.2, '#2b2f38', { n: 7 }).box(0.62, 0.1, 0.6, x, 0.56, -z + 1.2, '#3d4657', { r: 0.05 }).box(0.6, 0.75, 0.1, x, 0.75, -z + 1.5, '#3d4657', { r: 0.05 });
        if (r() < 0.5) { const top = pick(r, ['#ffffff', '#9fc4ff', '#ffc4d6', '#c9e7b5']); k.box(0.46, 0.5, 0.3, x, 0.66, -z + 1.15, top, { r: 0.12 }).ball(0.25, x, 1.42, -z + 1.12, '#ffd2ae').ball(0.265, x, 1.48, -z + 1.17, pick(r, ['#2d2320', '#5b3621', '#1b1b22']), { sy: 0.9 }); }
      }
    });
    k.box(15, 0.2, L, 0, 6.6, -L / 2, '#f1eee8');
    for (let z = 4; z < L; z += 8) { k.box(2.4, 0.08, 1.1, -3, 6.5, -z, '#ffffff', { glow: true }).box(2.4, 0.08, 1.1, 3, 6.5, -z, '#ffffff', { glow: true }).box(15, 0.3, 0.3, 0, 6.35, -z - 4, '#d9d4ca'); }
    const t = pick(r, ['오늘도 야근 환영', '회의는 짧게 (3시간)', '열정! 열정! 열정!', '점심시간 59분', '우린 가족입니다', '퇴근은 마음만']);
    k.box(4.2, 0.8, 0.1, 0, 5.65, -L + 12, '#ffffff').text(t, 4.0, 0.68, 0, 6.05, -L + 12.07, { bg: '#e83f4b', fg: '#fff' });
  },
  // Tuesday: downtown
  (k, r, v) => city(k, r, v, false),
  // Wednesday: the subway
  (k, r, v) => {
    ground(k, 16, '#cfd8dc'); k.box(6.9, 0.012, L, 0, 0, -L / 2, '#b8c5cb'); lanes(k, '#93a5ad');
    for (let z = 0; z < L; z += 1) k.box(0.34, 0.035, 0.8, -3.65, 0, -z - 0.5, '#ffd447').box(0.34, 0.035, 0.8, 3.65, 0, -z - 0.5, '#ffd447');
    [-1, 1].forEach((d) => {
      k.box(0.3, 7, L, d * 8, 0, -L / 2, '#e8f0ef').box(0.34, 0.7, L, d * 7.95, 2.9, -L / 2, d > 0 ? '#2fae7a' : '#3f7cf0');
      for (let y = 0; y < 7; y += 0.9) k.box(0.32, 0.03, L, d * 7.98, y, -L / 2, '#c4d2d1');
      if (v % 3 !== 1 || d > 0) {
        // a waiting train
        for (let c = 0; c < 2; c++) {
          const z = -10 - c * 20;
          k.box(1.9, 3.4, 19.4, d * 6.2, 0.25, z, '#e9eef2', { r: 0.35 }).box(1.94, 0.5, 19.2, d * 6.2, 1.0, z, d > 0 ? '#2fae7a' : '#3f7cf0');
          for (let i = 0; i < 6; i++) { const a = z - 7.8 + i * 3.1; k.box(0.06, 1.1, 1.5, d * 5.22, 1.95, a, '#fff3c2', { glow: true }); if (i % 2) k.box(0.05, 2.6, 1.4, d * 5.21, 0.5, a, '#c5ced6').box(0.07, 1.1, 0.5, d * 5.2, 1.8, a - 0.34, '#fff3c2', { glow: true }).box(0.07, 1.1, 0.5, d * 5.2, 1.8, a + 0.34, '#fff3c2', { glow: true }); else if (r() < 0.8) k.ball(0.26, d * 5.3, 2.3, a, pick(r, ['#2d2320', '#5b3621']), { n: 8, m: 6 }).ball(0.22, d * 5.26, 2.24, a + 0.02, '#ffd2ae', { n: 8, m: 6 }); }
        }
      } else for (let z = 5; z < L; z += 9) { k.box(0.8, 0.12, 2.8, d * 6, 0.5, -z, '#d9a05b', { r: 0.04 }).box(0.6, 0.5, 0.12, d * 6, 0, -z - 1, '#6b7680').box(0.6, 0.5, 0.12, d * 6, 0, -z + 1, '#6b7680'); k.box(0.12, 1.7, 3.4, d * 7.8, 3.8, -z, '#ffffff').text(pick(r, ['당신의 퇴근을\n응원합니다', '이번 역은\n집 근처 역', '월급은\n스쳐갈 뿐', '내일은\n목요일']), 3.2, 1.55, d * 7.72, 4.65, -z, { ry: -d * P / 2, bg: pick(r, ['#ff7a3d', '#8b5cf6', '#1f2937']), fg: '#fff' }); }
      for (let z = 5; z < L; z += 10) k.cyl(0.32, 0.32, 7, d * 4.7, 0, -z, '#f4f7f8', { n: 14 }).cyl(0.35, 0.35, 0.5, d * 4.7, 1.6, -z, d > 0 ? '#2fae7a' : '#3f7cf0', { n: 14 });
    });
    k.box(16, 0.2, L, 0, 6.9, -L / 2, '#4b5b66');
    for (let z = 2; z < L; z += 6) k.box(0.4, 0.08, 4.4, -2.2, 6.75, -z - 1, '#f3ffff', { glow: true }).box(0.4, 0.08, 4.4, 2.2, 6.75, -z - 1, '#f3ffff', { glow: true });
    k.box(5.4, 0.95, 0.2, 0, 5.05, -20, '#16202b', { r: 0.08 }).text(pick(r, ['집 방면  →', '막차 3분 전', '이번 역: 퇴근역', '환승: 침대행']), 5.1, 0.78, 0, 5.52, -19.88, { bg: '#16202b', fg: '#ffd447' });
  },
  // Thursday: the river at sunset
  (k, r, v) => {
    ground(k, 7.4, '#c97b63'); lanes(k, '#ffe3c4');
    k.box(16, 0.1, L, -11.8, -0.13, -L / 2, '#6fae62').box(3.4, 0.1, L, 5.4, -0.13, -L / 2, '#7cbb68').box(60, 0.05, L, 37, -0.75, -L / 2, '#7f6fc0');
    for (let i = 0; i < 70; i++) k.box(0.5 + r() * 2.2, 0.02, 0.09, 8.5 + r() * 26, -0.7, -r() * L, pick(r, ['#ffd9a0', '#ffc07f', '#c79be0']), { glow: true });
    for (let z = 0; z < L; z += 2.5) k.cyl(0.05, 0.05, 1, 7, 0, -z, '#f2efe9', { n: 6 });
    k.box(0.09, 0.09, L, 7, 0.95, -L / 2, '#f2efe9').box(0.07, 0.07, L, 7, 0.5, -L / 2, '#f2efe9');
    for (let i = 0; i < 9; i++) { const h = 5 + r() * 15; k.box(3 + r() * 3, h, 3, 52 + r() * 8, -0.7, -i * 4.6, pick(r, ['#8a5f9e', '#9c6aa3', '#7a5596'])); for (let j = 0; j < 7; j++) k.box(0.06, 0.5, 0.5, 50, 1 + r() * h * 0.8, -i * 4.6 + (r() - 0.5) * 2, '#ffe08a', { glow: true }); }
    for (let z = 4; z < L; z += 7) tree(k, r, -5.6 - r() * 1.5, -z, 1 + r() * 0.4, ['#e58a4a', '#d9703f', '#f0ab54', '#9fb256']);
    for (let i = 0; i < 4; i++) tree(k, r, -10 - r() * 7, -r() * L, 1.3 + r() * 0.5, ['#7fa650', '#c98a45', '#93b35a']);
    for (let z = 10; z < L; z += 20) lamp(k, -1, -z, '#fff0b0');
    if (v % 3 === 0) { k.cone(1.7, 1.9, -7.6, 0, -18, '#ff7a59', { n: 4, ry: P / 4 }).box(0.7, 0.9, 0.06, -7.6, 0, -16.85, '#7a2f22', { rx: -0.6 }).box(2.6, 0.03, 2, -8.2, 0, -14.5, '#fff1d6').box(0.6, 0.35, 0.5, -8.6, 0.03, -14.5, '#ffffff', { r: 0.05 }).text('치킨', 0.5, 0.25, -8.6, 0.22, -14.23, { bg: '#e83f4b', fg: '#fff' }); }
    if (v % 3 === 1) [0, 1].forEach((i) => { const x = 13 + i * 6, z = -12 - i * 14; k.ball(1.3, x, -0.1, z, '#ffffff', { sy: 0.6, sz: 1.4 }).ball(0.55, x, 1.3, z + 1, '#ffffff').cyl(0.25, 0.4, 1.2, x, 0.2, z + 0.9, '#ffffff').cone(0.18, 0.4, x, 1.1, z + 1.6, '#ff9f1c', { rx: P / 2 }).ball(0.07, x - 0.25, 1.45, z + 1.45, '#1c1c1e').ball(0.07, x + 0.25, 1.45, z + 1.45, '#1c1c1e'); });
    if (v % 3 === 2) { k.box(70, 0.7, 3.4, 22, 7.6, -20, '#b86a5e').box(70, 0.35, 0.2, 22, 8.3, -18.4, '#ffd9b0'); for (let x = -8; x < 55; x += 11) if (Math.abs(x) > 5) k.box(1.4, 9, 2.2, x, -1, -20, '#9c5a55'); for (let x = -10; x < 55; x += 3) k.box(0.2, 0.2, 0.2, x, 8.7, -18.3, '#fff2b0', { glow: true }); }
  },
  // Friday: neon night
  (k, r, v) => city(k, r, v, true),
  // Saturday: the beach
  (k, r, v) => {
    ground(k, 7.2, '#d9b07a'); for (let z = 0; z < L; z += 1) k.box(7.1, 0.02, 0.86, 0, 0, -z - 0.5, z % 2 ? '#e3bd89' : '#dcb37e'); lanes(k, '#fff3dc', 0.07);
    k.box(24, 0.1, L, -15.4, -0.14, -L / 2, '#ffe7ae').box(10, 0.1, L, 8.4, -0.14, -L / 2, '#ffe7ae').box(70, 0.05, L, 46, -0.24, -L / 2, '#25b8d9').box(3, 0.06, L, 13, -0.2, -L / 2, '#8fe9ee').box(0.7, 0.08, L, 11.6, -0.18, -L / 2, '#ffffff');
    for (let i = 0; i < 26; i++) k.box(1 + r() * 3, 0.02, 0.12, 15 + r() * 28, -0.18, -r() * L, '#d6fbff', { glow: true });
    for (let z = 5; z < L; z += 10) [-1, 1].forEach((d) => {
      const x = d * (5.4 + r() * 1.2), h = 4 + r() * 1.4, a = -z - r() * 3;
      for (let i = 0; i < 6; i++) k.cyl(0.13, 0.17, h / 6 + 0.05, x + d * i * i * 0.02, i * h / 6, a, i % 2 ? '#a8784c' : '#946640', { n: 7 });
      for (let i = 0; i < 8; i++) { const t = i / 8 * P * 2; k.box(0.5, 0.06, 1.9, x + d * 0.6 + Math.sin(t) * 0.85, h - 0.25, a + Math.cos(t) * 0.85, i % 2 ? '#2fae5f' : '#45c46f', { rx: 0.45, ry: t }); }
      k.ball(0.17, x + d * 0.5, h - 0.25, a + 0.2, '#6b4428').ball(0.17, x + d * 0.75, h - 0.3, a, '#6b4428');
    });
    for (let i = 0; i < 4; i++) { const d = i % 2 ? 1 : -1, x = d * (7.4 + r() * 1.5), z = -4 - i * 9.5; k.cyl(0.05, 0.05, 2.5, x, 0, z, '#ffffff', { n: 6 }); for (let s = 0; s < 8; s++) k.put(new THREE.ConeGeometry(1.6, 0.6, 1, 1, false, s * P / 4, P / 4), s % 2 ? '#ffffff' : pick(r, ['#ff5a5f', '#ff9f1c', '#3f7cf0']), x, 2.6, z); k.box(0.8, 0.12, 1.9, x + 0.9, 0.3, z, '#ffffff', { r: 0.04 }).box(0.8, 0.12, 0.8, x + 0.9, 0.5, z - 1.05, '#ffffff', { rx: 0.7, r: 0.04 }); }
    if (v % 2) k.box(3, 2.4, 2.6, -8.6, 0, -24, '#ff8fb0').box(3.6, 0.25, 3.2, -8.6, 2.4, -24, '#fff3dc').text('주말이다!', 2.8, 0.8, -7.08, 1.9, -24, { ry: P / 2, bg: '#ffffff', fg: '#e83f8b' }); else k.box(0.5, 2.2, 0.14, -6.2, 0, -14, '#ffd447', { r: 0.2, rz: 0.12 }).box(0.5, 2.2, 0.14, -7, 0, -14, '#22c7d9', { r: 0.2, rz: -0.08 });
  },
];
function city(k, r, v, night) {
  ground(k, 7.6, night ? '#2a2745' : '#5b6370'); lanes(k, night ? '#ff6fd8' : '#ffffff', 0.12);
  [-1, 1].forEach((d) => {
    k.box(3.6, 0.2, L, d * 5.6, -0.1, -L / 2, night ? '#3b3560' : '#d6cfc2').box(0.22, 0.24, L, d * 3.85, -0.1, -L / 2, night ? '#ff6fd8' : '#f2ede2', { glow: night });
    for (let z = 0; z < L; z += 2) k.box(3.5, 0.01, 0.05, d * 5.6, 0.1, -z, night ? '#2b2650' : '#bfb7a7');
    for (let z = 0; z < L; z += 8) building(k, r, d, -z - 4, 8, night);
    for (let z = 6 + (d + 1) * 2; z < L; z += 14) lamp(k, d, -z, night ? '#ffd9ff' : '#fff2b8');
    if (night) for (let z = 3; z < L; z += 13) {
      // street food tent
      const c = pick(r, ['#ff5a3d', '#ff9f1c']); k.box(1.5, 0.9, 2.4, d * 5.7, 0.1, -z, '#7a4326', { r: 0.05 }).box(1.9, 0.14, 2.9, d * 5.7, 2.4, -z, c, { rz: d * 0.12 });
      [-1.3, 1.3].forEach((a) => k.cyl(0.04, 0.04, 2.3, d * 5, 0.1, -z + a, '#ddd', { n: 6 })); k.ball(0.13, d * 5.2, 2.15, -z, '#fff0b0', { glow: true }).box(0.05, 0.5, 2.7, d * 4.82, 2.0, -z, c).text(pick(r, ['포장마차', '어묵 1개만', '붕어빵', '떡볶이']), 1.7, 0.44, d * 4.77, 2.25, -z, { ry: -d * P / 2, bg: '#fff4d6', fg: '#c2281d' }).text('불금', 0.8, 0.44, d * 5.7, 2.0, -z + 1.42, { bg: '#c2281d', fg: '#fff' });
    } else { for (let z = 9 - d * 3; z < L; z += 11) { k.box(1.1, 0.35, 1.1, d * 5.3, 0.1, -z, '#a8a093', { r: 0.05 }); tree(k, r, d * 5.3, -z, 0.95); } for (let i = 0; i < 3; i++) { const z = -r() * L, x = d * (6.1 + r() * 0.5), c = pick(r, ['#ff7a59', '#3f7cf0', '#ffd447', '#8b5cf6', '#ffffff']); k.box(0.42, 0.55, 0.28, x, 0.75, z, c, { r: 0.1 }).box(0.34, 0.68, 0.22, x, 0.1, z, '#33415c', { r: 0.06 }).ball(0.24, x, 1.55, z, '#ffd2ae').ball(0.25, x, 1.61, z + 0.05, pick(r, ['#2d2320', '#5b3621']), { sy: 0.9 }); } }
  });
  if (night) for (let z = 5; z < L; z += 10) for (let i = 0; i <= 14; i++) { const x = -7 + i; k.ball(0.1, x, 6.9 - Math.cos((i - 7) / 7 * P / 2) * 1.1, -z, pick(r, ['#ffd447', '#ff6fd8', '#5ff2ff', '#8dff9a']), { glow: true, n: 6, m: 5 }); }
  else { for (let x = -3; x <= 3; x += 1) k.box(0.55, 0.014, 2.6, x, 0, -L + 6, '#ffffff'); for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 60, y = 22 + r() * 8, z = -r() * L; for (let j = 0; j < 4; j++) k.ball(2 + r() * 1.4, x + j * 2.4 - 4, y + r(), z, '#ffffff', { sy: 0.6, n: 8, m: 6, glow: true }); } }
}
const cache = new Map();
export function chunk(day, variant) {
  const key = day * 10 + variant;
  if (!cache.has(key)) { const k = new Kit(); STAGE[day](k, rng(key * 7919 + 13), variant); cache.set(key, k.build(false)); }
  return cache.get(key).clone();
}

export function gate(day, week) {
  const c = ['#5b7cff', '#ff9f1c', '#2fae7a', '#ff7a59', '#e83fd0', '#12b5d9'][day], k = new Kit();
  [-1, 1].forEach((d) => { k.box(0.7, 5.6, 0.7, d * 4.1, 0, 0, c, { r: 0.14 }); for (let y = 0.6; y < 5; y += 0.9) k.box(0.74, 0.25, 0.74, d * 4.1, y, 0, '#ffffff'); });
  k.box(9.4, 1.6, 0.6, 0, 4.6, 0, c, { r: 0.2 }).text(`${week > 1 ? `${Math.min(week, 9)}주차 ` : ''}${DAYS[day]}요일${day === 5 ? '!!' : ''}`, 6.4, 1.25, 0, 5.4, 0.32, { bg: null, fg: '#ffffff' });
  for (let i = 0; i < 8; i++) k.box(1.1, 0.02, 0.7, -3.3 + (i % 8) * 0.94, 0.012, i % 2 ? 0.35 : -0.35, '#ffffff');
  return k.build(true);
}
export function flag(text) {
  const k = new Kit();
  [-1, 1].forEach((d) => k.cyl(0.07, 0.07, 3.7, d * 3.7, 0, 0, '#ffffff', { n: 8 }).ball(0.14, d * 3.7, 3.75, 0, '#ffd447'));
  k.box(7.4, 0.06, 0.06, 0, 3.6, 0, '#ffffff').text(text, 6.6, 0.8, 0, 3.15, 0.02, { bg: '#ffd447', fg: '#1c1c1e' }); 
  return k.build(true);
}

// ---------- obstacles ----------
// lo..hi is the height that hurts, hw the half width, len the depth. `days` limits a model to its stages.
const speech = (k, s, y, z = 0.3) => k.text(s, 1.7, 0.5, 0, y, z, { bg: '#ffffff', round: true });
function clerk(k, top, hair, extra) {
  k.box(0.2, 0.7, 0.24, -0.14, 0.02, 0, '#33415c', { r: 0.07 }).box(0.2, 0.7, 0.24, 0.14, 0.02, 0, '#33415c', { r: 0.07 }).box(0.24, 0.13, 0.38, -0.14, 0, 0.06, '#1b1b1f', { r: 0.05 }).box(0.24, 0.13, 0.38, 0.14, 0, 0.06, '#1b1b1f', { r: 0.05 });
  k.box(0.58, 0.62, 0.36, 0, 0.66, 0, top, { r: 0.13 }).box(0.17, 0.5, 0.17, -0.42, 0.98, 0.1, top, { rz: 0.7, r: 0.07 }).box(0.17, 0.5, 0.17, 0.42, 0.98, 0.1, top, { rz: -0.7, r: 0.07 }).ball(0.1, -0.62, 1.42, 0.12, '#ffd2ae').ball(0.1, 0.62, 1.42, 0.12, '#ffd2ae');
  k.ball(0.35, 0, 1.6, 0, '#ffd2ae', { n: 18 }).ball(0.375, 0, 1.7, -0.07, hair, { sy: 0.86, n: 18 }).ball(0.05, -0.12, 1.6, 0.33, '#1c1c1e').ball(0.05, 0.12, 1.6, 0.33, '#1c1c1e').ball(0.06, 0, 1.46, 0.32, '#c2453f');
  if (extra) extra(k);
}
export const THINGS = {
  // jump over
  files: { type: 'low', hi: 0.85, days: [0], why: '서류 더미에 걸림', make(k) { k.box(0.95, 0.42, 0.75, -0.42, 0, 0, '#c99a62', { r: 0.03 }).box(0.95, 0.42, 0.75, 0.5, 0, 0.03, '#b98a54', { r: 0.03 }).box(1, 0.4, 0.75, 0.03, 0.42, 0, '#d3a56c', { r: 0.03, ry: 0.06 }).text('보고서', 0.8, 0.27, 0.03, 0.62, 0.4, { bg: '#fff' }).text('급함', 0.55, 0.24, -0.42, 0.2, 0.39, { bg: '#e83f4b', fg: '#fff' }).text('매우 급함', 0.75, 0.24, 0.5, 0.2, 0.42, { bg: '#e83f4b', fg: '#fff' }); } },
  wet: { type: 'low', hi: 0.8, days: [0, 2], why: '미끄러운 바닥에 꽈당', make(k) { k.box(1.0, 0.95, 0.06, -0.4, 0, 0.16, '#ffd447', { rx: -0.22 }).box(1.0, 0.95, 0.06, -0.4, 0, -0.16, '#f2bd1d', { rx: 0.22 }).text('미끄럼\n주의', 0.8, 0.6, -0.4, 0.5, 0.22, { rx: -0.22, bg: null }).cyl(0.26, 0.2, 0.5, 0.6, 0, 0, '#3f7cf0').cyl(0.03, 0.03, 1.1, 0.66, 0.2, 0, '#c99a62', { rz: -0.3, n: 6 }).cyl(0.9, 0.9, 0.02, 0.1, 0, 0.3, '#a5dcf5', { sz: 0.6 }); } },
  barrier: { type: 'low', hi: 0.9, days: [1, 4], why: '공사장 울타리에 걸림', make(k) { [-0.85, 0.85].forEach((x) => k.box(0.12, 0.95, 0.5, x, 0, 0, '#ff7a1a', { r: 0.03 })); for (let i = 0; i < 6; i++) k.box(0.33, 0.3, 0.09, -0.83 + i * 0.332, 0.55, 0.05, i % 2 ? '#ffffff' : '#ff5a1f'); k.box(1.9, 0.12, 0.09, 0, 0.22, 0.05, '#ffffff').ball(0.1, -0.85, 1.02, 0, '#ffd447', { glow: true }).ball(0.1, 0.85, 1.02, 0, '#ffd447', { glow: true }).text('공사중', 0.8, 0.27, 0, 0.7, 0.11, { bg: '#1c1c1e', fg: '#ffd447' }); } },
  cones: { type: 'low', hi: 0.75, days: [1, 2, 4], why: '고깔에 걸려 넘어짐', make(k) { [-0.65, 0, 0.65].forEach((x) => k.box(0.5, 0.06, 0.5, x, 0, 0, '#ff5a1f').cone(0.22, 0.75, x, 0.05, 0, '#ff6b2b').cyl(0.12, 0.16, 0.15, x, 0.3, 0, '#ffffff')); } },
  picnic: { type: 'low', hi: 0.8, days: [3, 5], why: '남의 돗자리를 밟음', make(k) { k.box(2, 0.04, 1.2, 0, 0, 0, '#ff8f8f').box(1.96, 0.045, 0.2, 0, 0, 0.3, '#ffffff').box(1.96, 0.045, 0.2, 0, 0, -0.3, '#ffffff').box(0.85, 0.5, 0.6, -0.4, 0.04, 0, '#4fc3f7', { r: 0.08 }).box(0.87, 0.14, 0.62, -0.4, 0.5, 0, '#ffffff', { r: 0.05 }).text('맥주', 0.45, 0.24, -0.4, 0.3, 0.32, { bg: null, fg: '#fff' }).box(0.5, 0.3, 0.5, 0.5, 0.04, 0, '#ffffff', { r: 0.04 }).text('치킨', 0.4, 0.2, 0.5, 0.2, 0.26, { bg: '#e83f4b', fg: '#fff' }).ball(0.16, 0.45, 0.4, 0, '#d98236').ball(0.15, 0.62, 0.38, 0.05, '#c9742c'); } },
  castle: { type: 'low', hi: 0.85, days: [5], why: '모래성을 부숨', make(k) { k.box(1.5, 0.4, 0.9, 0, 0, 0, '#eec27c', { r: 0.05 }); [-0.55, 0, 0.55].forEach((x) => k.cyl(0.2, 0.24, 0.35, x, 0.4, 0, '#f3cd8d').cone(0.23, 0.25, x, 0.75, 0, '#e5b368')); k.box(0.2, 0.14, 0.02, 0.1, 1.12, 0, '#ff5a5f').cyl(0.015, 0.015, 0.35, 0, 0.95, 0, '#fff', { n: 5 }); } },
  // slide under
  meeting: { type: 'high', lo: 1.0, hi: 3, days: [0, 1, 2, 4], why: '긴급 회의에 끌려감', make(k) { bar(k, '긴급 회의', '#e83f4b', '#ffffff'); } },
  overtime: { type: 'high', lo: 1.0, hi: 3, days: [0, 1, 4], why: '야근 확정', make(k) { bar(k, '야근 확정', '#1c1c1e', '#ffd447'); } },
  dinner: { type: 'high', lo: 1.0, hi: 3, days: [1, 3, 4], why: '회식에 붙잡힘', make(k) { bar(k, '회식 전원 참석', '#ff9f1c', '#1c1c1e'); } },
  weekend: { type: 'high', lo: 1.0, hi: 3, days: [2, 3, 5], why: '주말 출근 당첨', make(k) { bar(k, '주말 출근', '#8b5cf6', '#ffffff'); } },
  // go round
  copier: { type: 'wall', hi: 3, days: [0], why: '복사기와 정면충돌', make(k) { k.box(1.6, 1.25, 1.0, 0, 0, 0, '#e6ebf1', { r: 0.08 }).box(1.55, 0.22, 0.95, 0, 1.25, 0, '#58657a', { r: 0.06 }).box(0.5, 0.05, 0.6, -0.95, 0.85, 0, '#cfd6de').box(0.45, 0.2, 0.05, 0.4, 1.05, 0.5, '#69f0ae', { glow: true }).box(1.2, 0.05, 0.05, 0, 0.35, 0.51, '#b5bec9').box(1.2, 0.05, 0.05, 0, 0.62, 0.51, '#b5bec9').box(0.6, 0.8, 0.02, -0.1, 1.45, 0.1, '#ffffff', { rx: -0.5 }).text('용지 걸림', 0.95, 0.3, -0.2, 0.86, 0.52, { bg: '#ff5a5f', fg: '#fff' }); } },
  cabinet: { type: 'wall', hi: 3, days: [0], why: '캐비닛에 부딪힘', make(k) { k.box(1.7, 2.3, 0.8, 0, 0, 0, '#7e90ad', { r: 0.05 }); [0.1, 0.82, 1.54].forEach((y) => [-0.42, 0.42].forEach((x) => k.box(0.76, 0.64, 0.05, x, y, 0.4, '#93a6c4', { r: 0.02 }).box(0.26, 0.06, 0.05, x, y + 0.42, 0.44, '#e8edf5'))); k.text('일거리', 0.9, 0.3, 0, 2.05, 0.45, { bg: '#fff27a' }).box(0.7, 0.3, 0.5, 0.2, 2.3, 0, '#c99a62'); } },
  kim: { type: 'wall', hi: 3, days: [0, 2], why: '"잠깐만요"에 붙잡힘', make(k) { clerk(k, '#8ec5ff', '#3a2a22', (q) => q.box(0.4, 0.5, 0.05, 0.62, 1.4, 0.2, '#ffffff', { rz: -0.2 })); speech(k, '잠깐만요!', 2.4); } },
  park: { type: 'wall', hi: 3, days: [0, 1, 4], why: '"이것만 하고 가"에 붙잡힘', make(k) { clerk(k, '#ffc4d6', '#5b3621'); speech(k, '이것만 하고 가', 2.4); } },
  bus: { type: 'wall', hi: 4, len: 7.4, days: [1], why: '버스 뒤에 쾅', make(k) { k.box(2.0, 2.4, 7.2, 0, 0.35, -3.2, '#2f9e5f', { r: 0.22 }).box(2.03, 0.8, 6.6, 0, 1.55, -3.2, '#1f2d3d').box(1.6, 0.75, 0.06, 0, 1.6, 0.4, '#8fc7e8').box(2.04, 0.14, 7.1, 0, 0.8, -3.2, '#ffffff'); [-1, 1].forEach((d) => { [-1.2, -5.6].forEach((z) => k.cyl(0.45, 0.45, 0.26, d * 0.9, 0.22, z, '#1b1d22', { rz: P / 2 })); k.box(0.34, 0.2, 0.06, d * 0.72, 0.85, 0.42, '#ff4b4b', { glow: true }); }); k.text('집 가는 버스', 1.5, 0.34, 0, 2.52, 0.42, { bg: '#1c1c1e', fg: '#ffb02e' }).text('만석', 0.6, 0.28, 0, 1.2, 0.42, { bg: '#fff' }); } },
  parked: { type: 'wall', hi: 3, len: 3.6, days: [1, 4], why: '주차된 차에 쾅', make(k) { car(k, 0, -1.8, '#ff7a59'); } },
  kiosk: { type: 'wall', hi: 3, days: [2], why: '개찰구에서 "잔액이 부족합니다"', make(k) { k.box(1.6, 2.3, 0.8, 0, 0, 0, '#2f7bff', { r: 0.1 }).box(1.2, 0.7, 0.05, 0, 1.3, 0.4, '#d9f7ff', { glow: true }).text('잔액이\n부족합니다', 1.1, 0.6, 0, 1.65, 0.44, { bg: '#ffffff', fg: '#e83f4b' }).box(0.5, 0.1, 0.1, 0, 0.8, 0.42, '#12305e').text('충전', 0.7, 0.26, 0, 2.12, 0.41, { bg: '#ffd447' }); } },
  crowd: { type: 'wall', hi: 3, days: [2], why: '퇴근길 인파에 막힘', make(k) { [['#ff8f6b', -0.5, 0], ['#6fa8ff', 0.5, 0.05], ['#ffd447', 0, -0.5]].forEach(([c, x, z]) => { const q = new Kit(); clerk(q, c, pickHair(x)); q.l.forEach((g) => { g.scale(0.86, 0.92, 0.86); g.translate(x, 0, z); k.l.push(g); }); }); speech(k, '내릴게요', 2.3); } },
  kickboard: { type: 'wall', hi: 3, days: [3], why: '널브러진 킥보드에 걸림', make(k) { [-0.45, 0.45].forEach((x, i) => { k.box(0.24, 0.1, 1.3, x, 0.16, 0, '#2ad18a', { r: 0.04 }).cyl(0.045, 0.045, 1.35, x, 0.2, 0.55, '#2b2f38', { n: 7, rx: 0.12 }).box(0.6, 0.07, 0.07, x, 1.5, 0.62, '#2b2f38').cyl(0.15, 0.15, 0.09, x, 0.1, 0.65, '#1b1d22', { rz: P / 2 }).cyl(0.15, 0.15, 0.09, x, 0.1, -0.6, '#1b1d22', { rz: P / 2 }).ball(0.07, x, 1.3, 0.7, '#fff7c9', { glow: true }); }); k.text('주차 금지', 1.2, 0.36, 0, 0.8, 0.8, { bg: '#e83f4b', fg: '#fff' }); } },
  duck: { type: 'wall', hi: 3, days: [3, 5], why: '거대 오리에게 튕김', make(k) { k.ball(0.95, 0, 0.75, -0.1, '#ffd83b', { sy: 0.8, sz: 1.1 }).ball(0.6, 0, 1.75, 0.2, '#ffd83b').ball(0.3, 0, 1.65, 0.78, '#ff8a1f', { sy: 0.45 }).ball(0.09, -0.24, 1.92, 0.7, '#1c1c1e').ball(0.09, 0.24, 1.92, 0.7, '#1c1c1e').ball(0.4, -0.85, 0.85, -0.2, '#f7c91e', { sy: 0.6, sz: 1.4 }).ball(0.4, 0.85, 0.85, -0.2, '#f7c91e', { sy: 0.6, sz: 1.4 }); } },
  truck: { type: 'wall', hi: 4, len: 3.4, days: [4], why: '야식 트럭의 유혹에 짐', make(k) { k.box(1.95, 1.9, 3.3, 0, 0.45, -1.5, '#ff5aa5', { r: 0.18 }).box(1.4, 0.7, 0.06, 0, 1.3, 0.17, '#fff0b0', { glow: true }).box(1.9, 0.1, 0.7, 0, 2.1, 0.4, '#ffffff', { rx: 0.25 }).text('야식', 1.2, 0.42, 0, 0.9, 0.19, { bg: '#1d1740', fg: '#5ff2ff' }); [-1, 1].forEach((d) => [-0.5, -2.6].forEach((z) => k.cyl(0.38, 0.38, 0.25, d * 0.88, 0.1, z, '#1b1d22', { rz: P / 2 }))); } },
  hut: { type: 'wall', hi: 3, days: [5], why: '월요일 생각에 멈춤', make(k) { k.box(0.16, 1.7, 0.16, 0, 0, 0, '#946640').box(1.8, 0.6, 0.12, 0, 1.55, 0, '#fff3dc', { r: 0.05 }).text('내일모레 월요일', 1.6, 0.46, 0, 1.85, 0.08, { bg: '#fff3dc', fg: '#c2281d' }).box(1.4, 0.45, 0.1, 0, 0.85, 0, '#fff3dc', { r: 0.05 }).text('돌아가', 1.1, 0.34, 0, 1.08, 0.07, { bg: '#fff3dc' }).ball(0.5, 0, 0.1, 0, '#eec27c', { sy: 0.4 }); } },
  // comes at you
  cart: { type: 'wall', hi: 3, move: 0.35, days: [0, 2], why: '카트에 치임', make(k) { k.box(1.3, 0.1, 1.5, 0, 0.3, 0, '#5f7185', { r: 0.03 }).box(0.08, 1.2, 0.08, -0.6, 0.35, -0.7, '#c9d3de').box(0.08, 1.2, 0.08, 0.6, 0.35, -0.7, '#c9d3de').box(1.3, 0.08, 0.08, 0, 1.5, -0.7, '#c9d3de').box(1.1, 0.5, 0.9, 0, 0.4, 0.1, '#c99a62', { r: 0.03 }).box(0.95, 0.5, 0.8, 0.05, 0.9, 0.05, '#d3a56c', { r: 0.03, ry: 0.15 }).box(0.7, 0.42, 0.6, -0.05, 1.4, 0, '#b98a54', { r: 0.03, ry: -0.2 }).text('추가 업무', 0.9, 0.32, 0, 0.66, 0.57, { bg: '#e83f4b', fg: '#fff' }); wheels(k); } },
  taxi: { type: 'wall', hi: 3, len: 3.6, move: 0.5, days: [1, 4], why: '택시와 정면충돌', make(k) { car(k, 0, -1.8, '#ff9f1c', { taxi: true }); } },
  bike: { type: 'wall', hi: 3, move: 0.45, days: [3], why: '자전거와 충돌', make(k) { [-0.62, 0.62].forEach((z) => k.torus(0.38, 0.05, 0, 0.42, z, '#1b1d22', { ry: P / 2 })); k.box(0.07, 0.07, 1.0, 0, 0.72, 0, '#ff5a5f').box(0.6, 0.06, 0.06, 0, 1.15, 0.5, '#2b2f38').cyl(0.03, 0.03, 0.6, 0, 0.6, 0.55, '#ff5a5f', { n: 6 }); k.box(0.46, 0.62, 0.32, 0, 0.98, -0.08, '#22c7d9', { r: 0.12, rx: 0.35 }).ball(0.28, 0, 1.85, 0.12, '#ffd2ae').ball(0.31, 0, 1.94, 0.08, '#ff5a5f', { sy: 0.75 }).box(0.13, 0.55, 0.15, -0.24, 0.85, 0.32, '#22c7d9', { rx: -1.0, r: 0.05 }).box(0.13, 0.55, 0.15, 0.24, 0.85, 0.32, '#22c7d9', { rx: -1.0, r: 0.05 }).box(0.17, 0.6, 0.18, -0.16, 0.45, 0.05, '#1f2937', { r: 0.06 }).box(0.17, 0.6, 0.18, 0.16, 0.35, 0.15, '#1f2937', { r: 0.06 }).box(0.06, 0.05, 0.02, -0.1, 1.84, 0.39, '#1c1c1e').box(0.06, 0.05, 0.02, 0.1, 1.84, 0.39, '#1c1c1e'); } },
};
function pickHair(x) { return x < 0 ? '#2d2320' : x > 0 ? '#5b3621' : '#1b1b22'; }
function wheels(k) { [-1, 1].forEach((a) => [-0.6, 0.6].forEach((z) => k.cyl(0.14, 0.14, 0.1, a * 0.5, 0.08, z, '#1b1d22', { rz: P / 2, n: 10 }))); }
function bar(k, s, bg, fg) { [-1, 1].forEach((d) => k.cyl(0.07, 0.07, 2.5, d * 0.98, 0, 0, '#dfe5ec', { n: 8 }).cyl(0.22, 0.26, 0.1, d * 0.98, 0, 0, '#58657a')); k.box(2.1, 0.95, 0.12, 0, 1.25, 0, bg, { r: 0.05 }).text(s, 1.95, 0.8, 0, 1.73, 0.075, { bg, fg }).box(2.1, 0.1, 0.16, 0, 1.15, 0, '#ffffff').box(2.1, 0.1, 0.16, 0, 2.2, 0, '#ffffff'); }
const built = new Map(), idle = {};
export function take(name) {
  if (idle[name] && idle[name].length) { const o = idle[name].pop(); o.visible = true; return o; }
  if (!built.has(name)) { const k = new Kit(); THINGS[name].make(k); built.set(name, k.build(true)); }
  return built.get(name).clone();
}
export function give(name, o) { o.visible = false; (idle[name] = idle[name] || []).push(o); }

export const POWERS = {
  dash: { label: '커피 부스터', icon: '☕', sec: 4, make: (k) => k.cyl(0.32, 0.24, 0.72, 0, -0.36, 0, '#ffffff', { n: 18 }).cyl(0.335, 0.27, 0.3, 0, -0.18, 0, '#a5673f', { n: 18 }).cyl(0.35, 0.35, 0.1, 0, 0.34, 0, '#3a2a22', { n: 18 }).text('힘', 0.3, 0.24, 0, -0.03, 0.32, { bg: null, fg: '#fff' }) },
  magnet: { label: '월급 자석', icon: '🧲', sec: 9, make: (k) => k.torus(0.3, 0.12, 0, 0.05, 0, '#e83f4b', { arc: P }).cyl(0.12, 0.12, 0.3, -0.3, -0.24, 0, '#e83f4b').cyl(0.12, 0.12, 0.3, 0.3, -0.24, 0, '#e83f4b').cyl(0.125, 0.125, 0.16, -0.3, -0.38, 0, '#ffffff').cyl(0.125, 0.125, 0.16, 0.3, -0.38, 0, '#ffffff') },
  shield: { label: '연차 방패', icon: '🏖️', sec: 0, make: (k) => k.box(0.95, 0.6, 0.08, 0, -0.3, 0, '#2ad18a', { r: 0.05 }).text('연차', 0.85, 0.5, 0, 0, 0.05, { bg: '#ffffff', fg: '#118a56' }).text('연차', 0.85, 0.5, 0, 0, -0.05, { ry: P, bg: '#ffffff', fg: '#118a56' }) },
};
export function power(name) { if (!built.has('p' + name)) { const k = new Kit(); POWERS[name].make(k); k.torus(0.68, 0.045, 0, 0, 0, '#ffd447', { glow: true, n: 28 }); built.set('p' + name, k.build(false)); } return built.get('p' + name).clone(); }

// ---------- the course ----------
// Rows come from one seed, so a friend who opens a challenge link meets the very same obstacles.
export function course(seed) {
  const r = rng(seed); let z = 46, last = '', blocked = [0, 0, 0], sincePower = 0, free = 1;
  return function row(speed) {
    const day = Math.floor(z / DAY) % 6, out = { z, day, things: [], coins: [], power: null };
    const into = z % DAY, easy = day === 5 ? 0.45 : Math.min(1, 0.35 + z / 1500);
    const near = into < 16 || into > DAY - 8; // keep the gates clear
    const safe = Math.floor(r() * 3), names = Object.keys(THINGS).filter((n) => THINGS[n].days.includes(day));
    let long = 0;
    if (!near) {
      const n = r() < 0.32 + easy * 0.3 ? 2 : 1, open = [0, 1, 2].filter((l) => !blocked[l]);
      const order = open.sort(() => r() - 0.5);
      let walls = 0;
      for (let i = 0; i < Math.min(n + (r() < easy * 0.42 ? 1 : 0), order.length); i++) {
        const l = order[i];
        let pool = names.filter((m) => THINGS[m].type !== 'wall' || (l !== safe && walls < 2));
        if (l !== safe && r() < 0.55) pool = pool.filter((m) => THINGS[m].type === 'wall');
        if (z < 110) pool = pool.filter((m) => !THINGS[m].move);
        pool = pool.filter((m) => m !== last || pool.length === 1);
        const name = pool[Math.floor(r() * pool.length)]; if (!name) continue;
        const t = THINGS[name]; last = name;
        if (t.type === 'wall') walls++;
        if (t.move) { blocked[l] = 3; } // the lane behind a moving thing stays empty, it has to drive through
        long = Math.max(long, t.len || 0);
        out.things.push({ name, lane: l, z });
      }
    }
    for (let l = 0; l < 3; l++) if (blocked[l]) blocked[l]--;
    // coins: along the way round, or in an arc over something to jump
    const gap = Math.max(13.5, speed * (1.12 - 0.3 * Math.min(1, z / 2600))) + long;
    const busy = (l) => out.things.find((t) => t.lane === l), low = out.things.find((t) => THINGS[t.name].type === 'low');
    if (r() < (day === 5 ? 1 : 0.62)) {
      if (low && r() < 0.6) for (let i = -3; i <= 3; i++) out.coins.push({ lane: low.lane, z: z + i * 1.35, y: 0.9 + 1.65 * (1 - (i / 3.6) ** 2) });
      else { let l = free; if (busy(l)) l = [0, 1, 2].find((x) => !busy(x)); if (l !== undefined) { const n = day === 5 ? 9 : 6; for (let i = 0; i < n; i++) out.coins.push({ lane: l, z: z - 3 + i * Math.min(1.5, (gap - 3) / n), y: 0.9 }); } }
      if (r() < 0.45) free = Math.floor(r() * 3);
    }
    sincePower += gap;
    if (sincePower > 150 && !near && z > 90 && r() < 0.5) { const l = [0, 1, 2].filter((x) => !busy(x) && !blocked[x]); if (l.length) { out.power = { name: ['dash', 'magnet', 'shield'][Math.floor(r() * 3)], lane: l[Math.floor(r() * l.length)], z: z + gap / 2 }; sincePower = 0; } }
    z += gap;
    return out;
  };
}
