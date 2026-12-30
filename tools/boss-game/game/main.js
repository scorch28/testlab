// 칼퇴런: a three-lane runner. The player stays at z = 0 and the world slides past.
import * as THREE from 'three';
import { Kit, bend, lit, glow, sign, atlas, curved, room } from './kit.js';
import { SKINS, person, boss as makeBoss, animate } from './actors.js';
import * as W from './world.js';
import * as snd from './audio.js';

const $ = (id) => document.getElementById(id), root = $('game');
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
const track = (n, p) => window.track && window.track(n, p);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const num = (n) => Math.floor(n).toLocaleString('ko-KR');

const q = new URLSearchParams(location.search);
const rival = clamp(parseInt(q.get('m'), 10) || 0, 0, 99999), rivalSeed = parseInt(q.get('s'), 10) || 0;
const save = { best: store.get('run-best', 0), coins: store.get('run-coins', 0), own: store.get('run-own', ['intern']), skin: store.get('run-skin', 'intern') };
if (!SKINS.some((s) => s.id === save.skin && save.own.includes(s.id))) save.skin = 'intern';

let renderer, scene, cam, sun, hemi, sky, world, hero, chaser, coinMesh, dust, shadowOK = true, ratio;
let skinAt = SKINS.findIndex((s) => s.id === save.skin);
const S = { mode: 'menu', pos: 0, speed: 0 };
const chunks = new Map(), gates = new Map(), rows = [], coins = [], powers = [];
let next, seed, mark;

// ---------- scene ----------
function setup() {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  ratio = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog('#fff', 50, 130);
  cam = new THREE.PerspectiveCamera(60, 1, 0.1, 260);
  hemi = new THREE.HemisphereLight('#fff', '#999', 1.5); scene.add(hemi);
  sun = new THREE.DirectionalLight('#fff', 2); sun.position.set(-7, 15, 7); sun.target.position.set(0, 0, -7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 19, bottom: -13, near: 1, far: 45 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, disc: { value: new THREE.Vector4(0.24, 0.36, 0, 1) }, tint: { value: new THREE.Color('#fff2c2') } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'varying vec2 p; uniform vec3 top, low, tint; uniform vec4 disc; void main(){ vec3 c = mix(low, top, smoothstep(.12, 1., p.y)); vec2 d = (p - disc.xy) * vec2(disc.w, 1.); float r = length(d); c = mix(c, tint, disc.z * (smoothstep(.125, .115, r) + .35 * exp(-r * 5.))); gl_FragColor = vec4(c, 1.); \n#include <colorspace_fragment>\n }',
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  world = new THREE.Group(); scene.add(world);
  const ck = new Kit(); ck.cyl(0.34, 0.34, 0.1, 0, -0.05, 0, '#ffc21a', { n: 20 }).cyl(0.25, 0.25, 0.13, 0, -0.065, 0, '#ffe169', { n: 20 }).box(0.09, 0.15, 0.3, 0, -0.075, 0, '#e09b00');
  const cg = ck.build(false).children[0].geometry; cg.rotateX(Math.PI / 2);
  coinMesh = new THREE.InstancedMesh(cg, curved(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#8a5a00' })), 160); coinMesh.frustumCulled = false; world.add(coinMesh);
  chaser = makeBoss(); scene.add(chaser);
  chaser.say = ['야근하자!', '어디 가나!', '보고서는?!', '잠깐 회의!'].map((s) => { const g = new Kit().text(s, 1.7, 0.52, 0, 0, 0, { bg: '#ffffff', fg: '#d0201c', round: true }).build(false); g.position.set(0, 2.55, 0); g.visible = false; chaser.add(g); return g; });
  dress();
  const n = 140, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  dust = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, opacity: 0.95 })); dust.frustumCulled = false; dust.p = Array.from({ length: n }, () => ({ t: 0 })); dust.i = 0; scene.add(dust);
  resize(); addEventListener('resize', resize);
}
function resize() {
  const w = root.clientWidth, h = root.clientHeight; renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix(); sky.material.uniforms.disc.value.w = cam.aspect;
}
function dress() {
  if (hero) scene.remove(hero);
  hero = person(SKINS[skinAt]); scene.add(hero);
  hero.aura = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#5dffb4', transparent: true, opacity: 0.17, depthWrite: false })); hero.aura.position.y = 0.95; hero.aura.visible = false; hero.add(hero.aura);
}
const cA = new THREE.Color(), cB = new THREE.Color();
function light(pos) {
  const d = Math.max(0, pos + 30) / W.DAY, a = W.LOOK[Math.floor(d) % 6], b = W.LOOK[(Math.floor(d) + 1) % 6], k = clamp((d % 1 - 0.95) / 0.05, 0, 1);
  const m = (n, out) => out.copy(cA.set(a[n]).lerp(cB.set(b[n]), k)), v = (n) => lerp(a[n], b[n], k), u = sky.material.uniforms;
  m('top', u.top.value); m('low', u.low.value); m('low', scene.fog.color); m('sun', sun.color); m('sky', hemi.color); m('gnd', hemi.groundColor);
  sun.intensity = v('s'); hemi.intensity = v('a'); scene.fog.near = v('near'); scene.fog.far = v('far');
  const disc = [0, 0.5, 0, 1, 0.85, 0.9]; u.disc.value.z = lerp(disc[Math.floor(d) % 6], disc[(Math.floor(d) + 1) % 6], k);
}
function build(pos) {
  const first = Math.floor((pos - 14) / W.CHUNK), last = Math.floor((pos + 170) / W.CHUNK);
  for (const [i, c] of chunks) if (i < first || i > last) { world.remove(c); chunks.delete(i); }
  for (let i = first; i <= last; i++) if (!chunks.has(i)) {
    const day = i < 0 ? 0 : Math.floor(i * W.CHUNK / W.DAY) % 6, c = W.chunk(day, ((i * 7) % 3 + 3) % 3);
    c.position.z = -i * W.CHUNK; world.add(c); chunks.set(i, c);
    if (i > 0 && (i * W.CHUNK) % W.DAY === 0) { const g = W.gate(day, Math.floor(i * W.CHUNK / W.DAY / 6) + 1); g.position.z = -i * W.CHUNK; world.add(g); gates.set(i, g); }
  }
  for (const [i, g] of gates) if (i * W.CHUNK < pos - 14) { world.remove(g); gates.delete(i); }
}
function burst(x, y, z, n, colors, pow = 4) {
  const pos = dust.geometry.attributes.position, c = dust.geometry.attributes.color;
  for (let i = 0; i < n; i++) { const j = dust.i = (dust.i + 1) % dust.p.length; pos.setXYZ(j, x, y, z); cA.set(colors[i % colors.length]); c.setXYZ(j, cA.r, cA.g, cA.b); dust.p[j] = { t: 0.35 + Math.random() * 0.4, x: (Math.random() - 0.5) * pow * 1.6, y: Math.random() * pow, z: (Math.random() - 0.3) * pow }; }
  c.needsUpdate = true;
}

// ---------- a run ----------
function clear() {
  rows.splice(0).forEach((o) => { world.remove(o.g); W.give(o.name, o.g); });
  coins.length = 0; powers.splice(0).forEach((p) => world.remove(p.g));
  if (mark) { world.remove(mark); mark = null; }
}
function reset() {
  clear();
  seed = rivalSeed && !S.free ? rivalSeed : 1 + Math.floor(Math.random() * 999999);
  next = W.course(seed);
  Object.assign(S, { pos: 0, speed: 11, lane: 1, from: 1, x: 0, y: 0, vy: 0, slide: 0, want: null, phase: 0, near: 3.2, safe: 0, dash: 0, magnet: 0, shield: false, got: 0, day: 0, week: 0, shake: 0, tilt: 0, revived: false, why: '', t: 0, upTo: 0, beat: false, bossZ: 3.4, bossX: 0, smash: 0 });
  if (rival) { mark = W.flag(`친구 기록 ${num(rival)}m`); mark.position.z = -rival; world.add(mark); }
}
function go() {
  snd.unlock(); snd.fx('tap'); reset(); S.mode = 'run'; S.intro = 0; show('hud'); snd.start(); snd.mood(11, 0); hud(true);
  track('game_start', { challenged: rival ? 'yes' : 'no' });
  if (S.runs === undefined) S.runs = 0;
  S.runs++; $('tip').hidden = store.get('run-plays', 0) > 2; store.set('run-plays', store.get('run-plays', 0) + 1);
}
function spawn() {
  while (S.upTo < S.pos + 135) {
    const r = next(S.speed0 || speedAt(S.upTo)); S.upTo = r.z;
    for (const t of r.things) { const T = W.THINGS[t.name], g = W.take(t.name); g.position.set((t.lane - 1) * W.LANE, 0, -t.z); world.add(g); rows.push({ ...t, g, T, len: T.len || 0.7 }); }
    r.coins.forEach((c) => coins.push({ ...c, x: (c.lane - 1) * W.LANE }));
    if (r.power) { const g = W.power(r.power.name); g.position.set((r.power.lane - 1) * W.LANE, 1.1, -r.power.z); world.add(g); powers.push({ ...r.power, g }); }
  }
}
// The course is laid out for this speed whatever the player does, so it is the same for everybody.
const speedAt = (z) => 11 + 13 * (1 - Math.exp(-Math.max(0, z) / 1500));
function act(a) {
  if (S.mode !== 'run') return;
  if (a === 'left' || a === 'right') { const l = clamp(S.lane + (a === 'left' ? -1 : 1), 0, 2); if (l !== S.lane) { S.from = S.lane; S.lane = l; snd.fx('lane'); } }
  else if (a === 'up') { if (S.y < 0.02 || (S.vy < 0 && S.y < 0.7)) jump(); else S.want = { a, t: 0.16 }; }
  else if (a === 'down') { if (S.y > 0.05) { S.vy = -24; S.want = { a, t: 0.4 }; } else slide(); }
}
function jump() { S.vy = 12.2; S.y = Math.max(S.y, 0.021); S.slide = 0; S.want = null; snd.fx('jump'); burst(S.x, 0.1, 0, 5, ['#ffffff'], 2); }
function slide() { S.slide = 0.62; S.want = null; snd.fx('slide'); }
function hit(o, side) {
  if (S.dash > 0 || S.safe > 0) { if (S.dash > 0) smash(o); return; }
  if (S.shield) { S.shield = false; S.safe = 1.2; smash(o); note('연차 사용! 한 번 봐줌'); return; }
  if (side) {
    S.lane = S.from; S.safe = 0.5; S.shake = 0.35; snd.fx('bump'); snd.buzz(60);
    if (S.near > 0.2 && S.pos > 60) { S.why = '부장님 손에 딱 잡힘'; return caught(); }
    S.near = 5.5; note('부장님이 바짝 붙었다!'); return;
  }
  S.why = o.T.why; caught();
}
function smash(o) { o.dead = true; o.fly = 0.6; S.shake = 0.3; S.smash++; snd.fx('smash'); snd.buzz(40); burst(o.g.position.x, 1, -2, 22, ['#ffd447', '#ff5a5f', '#ffffff', '#5dffb4'], 8); }
function caught() {
  S.mode = 'caught'; S.end = 0; S.shake = 0.6; snd.stop(); snd.fx('crash'); snd.buzz([120, 60, 200]);
  burst(S.x, 1.2, -0.4, 26, ['#ffd447', '#ffffff', '#ff5a5f'], 7); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on');
}
function step(dt) {
  S.t += dt;
  const fast = S.dash > 0 ? 1.5 : 1; S.speed = lerp(S.speed, speedAt(S.pos) * fast, ease(4, dt)); S.pos += S.speed * dt;
  ['near', 'safe', 'dash', 'magnet', 'slide'].forEach((k) => { S[k] = Math.max(0, S[k] - dt); });
  if (S.wasDash && S.dash <= 0) S.safe = 0.9; S.wasDash = S.dash > 0;
  // sideways
  const tx = (S.lane - 1) * W.LANE, ox = S.x; S.x += clamp(tx - S.x, -15 * dt, 15 * dt); S.tilt = lerp(S.tilt, (S.x - ox) / Math.max(dt, 0.001) * 0.022, ease(14, dt));
  // up and down
  if (S.y > 0 || S.vy > 0) { S.vy -= 38 * dt; S.y += S.vy * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; burst(S.x, 0.1, 0, 4, ['#ffffff'], 1.6); if (S.want) act(S.want.a); } }
  if (S.want && (S.want.t -= dt) < 0) S.want = null;
  spawn();
  const feet = S.y, top = S.y + (S.slide > 0 ? 0.85 : 1.7);
  for (let i = rows.length - 1; i >= 0; i--) {
    const o = rows[i], z = o.z - S.pos;
    if (o.dead) { o.fly -= dt; o.g.position.y += 14 * dt; o.g.position.z -= 26 * dt; o.g.rotation.x -= 9 * dt; o.g.rotation.z += 5 * dt; if (o.fly < 0) { o.g.rotation.set(0, 0, 0); drop(i); } continue; }
    const real = o.T.move && z > 0 ? z * (1 + o.T.move) : z; o.g.position.z = -(S.pos + real);
    if (o.name === 'taxi' || o.name === 'bike' || o.name === 'cart') o.g.position.y = Math.abs(Math.sin(S.t * 18)) * 0.03;
    if (real < -o.len - 9) { drop(i); continue; }
    const inZ = real < 0.42 && real > -o.len - 0.25, dx = Math.abs(o.g.position.x - S.x);
    if (inZ && dx < 1.22 && feet < o.T.hi * (o.T.type === 'low' ? 0.72 : 1) && top > (o.T.lo || 0) + 0.02) {
      if (S.dash > 0) smash(o); else if (S.safe <= 0) { hit(o, S.from !== S.lane && dx > 0.62 && real < 0.1 - S.speed * dt); if (S.mode !== 'run') return; }
    } else if (!o.past && real < -o.len && dx < 1.9 && dx >= 1.22 && o.T.type === 'wall') o.past = true;
  }
  // coins
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i], z = c.z - S.pos;
    if (S.magnet > 0 && z < 13 && z > -1) c.pull = true;
    if (c.pull) { const k = ease(11, dt); c.x = lerp(c.x, S.x, k); c.y = lerp(c.y, S.y + 0.9, k); c.z = lerp(c.z, S.pos + 0.2, k); }
    if (z < -6) { coins.splice(i, 1); continue; }
    if (Math.abs(c.z - S.pos) < 0.95 && Math.abs(c.x - S.x) < 0.95 && Math.abs(c.y - S.y - 0.9) < 1.15) { coins.splice(i, 1); S.got++; snd.fx('coin'); burst(c.x, c.y, 0, 5, ['#ffe169', '#ffffff'], 3); $('coin').parentNode.classList.toggle('pop'); }
  }
  for (let i = powers.length - 1; i >= 0; i--) {
    const p = powers[i], z = p.z - S.pos; p.g.rotation.y += dt * 2.6; p.g.position.y = 1.15 + Math.sin(S.t * 4) * 0.13;
    if (Math.abs(z) < 1 && Math.abs(p.g.position.x - S.x) < 1.1) { const D = W.POWERS[p.name]; if (p.name === 'shield') S.shield = true; else S[p.name] = D.sec; note(`${D.icon} ${D.label}!`); snd.fx('power'); burst(S.x, 1.2, -0.5, 20, ['#ffd447', '#ffffff', '#5dffb4'], 6); world.remove(p.g); powers.splice(i, 1); } else if (z < -8) { world.remove(p.g); powers.splice(i, 1); }
  }
  const d = Math.floor(S.pos / W.DAY); if (d !== S.day) { S.day = d; const w = Math.floor(d / 6); snd.fx('day'); snd.mood(S.speed, w); note(d % 6 === 5 ? '주말이다!! 월급 쓸어담자' : `${w ? `${w + 1}주차 ` : ''}${W.DAYS[d % 6]}요일 돌입!`, true); burst(S.x, 3, -5, 40, ['#ffd447', '#ff6fd8', '#5ff2ff', '#8dff9a'], 9); }
  if (rival && !S.beat && S.pos > rival) { S.beat = true; note('🏆 친구 기록 돌파!', true); snd.fx('buy'); }
  if (Math.floor(S.t * 2) !== S.tick) { S.tick = Math.floor(S.t * 2); snd.mood(S.speed, Math.floor(S.day / 6)); }
  hud();
}
function drop(i) { const o = rows[i]; o.g.position.y = 0; world.remove(o.g); W.give(o.name, o.g); rows.splice(i, 1); }

// ---------- drawing ----------
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), look = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(1, 2, -5);
function pose(dt) {
  const run = S.mode === 'run', stride = run ? S.speed * 0.82 : 4; S.phase = (S.phase || 0) + stride * dt;
  world.position.z = S.pos; bend.value.x = calm ? 0 : Math.sin(S.pos / 170) * 0.0011; build(S.pos); light(S.pos);
  let n = 0; Q.setFromAxisAngle(UP, performance.now() / 260);
  for (const c of coins) if (n < 160 && c.z - S.pos < 120) coinMesh.setMatrixAt(n++, M.compose(V.set(c.x, c.y, -c.z), Q, ONE));
  coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
  hero.aura.visible = run && (S.shield || S.dash > 0); hero.aura.material.color.set(S.dash > 0 ? '#ffb02e' : '#5dffb4');
  if (S.mode === 'menu') {
    hero.position.set(0, 0, 0); hero.rotation.set(0, Math.sin(S.phase * 0.12) * 0.35 - 0.12, 0); animate(hero, S.cheer > 0 ? 'cheer' : 'idle', S.phase * (S.cheer > 0 ? 3 : 1), ease(10, dt)); S.cheer = Math.max(0, (S.cheer || 0) - dt);
    chaser.visible = true; chaser.position.set(1.15, 0, 2.6); chaser.rotation.set(0, -0.2, 0); animate(chaser, 'idle', S.phase, 1); chaser.aL.rotation.x = chaser.aR.rotation.x = 0.55; chaser.aL.low.rotation.x = chaser.aR.low.rotation.x = 1.9; chaser.aL.rotation.z = 0.35; chaser.aR.rotation.z = -0.35;
    const wide = cam.aspect > 1; eye.lerp(V.set(wide ? 0.45 : 0.2, 1.9, wide ? -4.9 : -6.4), ease(5, dt)); look.lerp(V.set(wide ? 0.45 : 0, wide ? 0.95 : 1.25, 0), ease(5, dt)); cam.fov = 50;
  } else {
    hero.position.set(S.x, S.y, 0); hero.rotation.set(0, -S.tilt * 1.6, -S.tilt); 
    if (run) { animate(hero, S.slide > 0 ? 'slide' : S.y > 0.05 ? 'jump' : 'run', S.phase, ease(S.slide > 0 || S.y > 0.05 ? 18 : 30, dt)); hero.visible = !(S.safe > 0 && S.dash <= 0 && Math.floor(S.t * 14) % 2); }
    else { hero.visible = true; animate(hero, 'fall', 0, ease(9, dt)); hero.position.z = Math.min(0.9, S.end * 3); }
    // the boss falls behind when all goes well and breathes down the neck after a stumble
    const close = S.near > 0 || !run; S.bossZ = lerp(S.bossZ, !run ? 1.55 : close ? 1.7 : 9.5, ease(!run ? 5 : close ? 4.5 : 1.1, dt)); S.bossX = lerp(S.bossX, S.x + (run ? (S.lane === 2 ? -1.45 : 1.45) : -0.95), ease(6, dt));
    chaser.visible = S.bossZ < 8; chaser.position.set(S.bossX, run ? Math.abs(Math.cos(S.phase)) * 0.06 : 0, S.bossZ); chaser.rotation.set(0, run ? 0 : -0.5, 0); animate(chaser, run ? 'chase' : 'cheer', S.phase * (run ? 1 : 2.4), ease(16, dt));
    if (S.dash > 0 && Math.random() < 0.7) burst(S.x + (Math.random() - 0.5), 0.3 + Math.random(), 0.6, 1, ['#ffb02e', '#ffe169'], 2);
    const wide = cam.aspect > 1; S.intro = Math.min(1, (S.intro ?? 1) + dt / 0.9);
    const rate = S.intro < 1 ? 4.5 : 11;
    if (run) { eye.lerp(V.set(S.x * 0.72, 4.15 + S.y * 0.25, wide ? 6.6 : 7.4), ease(rate, dt)); look.lerp(V.set(S.x * 0.62, 1.35 + S.y * 0.2, -6.5), ease(rate, dt)); }
    else { eye.lerp(V.set(S.x * 0.4 + 1.5, 2.3, -4.9), ease(3.2, dt)); look.lerp(V.set(S.x - 0.35, 1.35, 0.8), ease(4, dt)); }
    cam.fov = lerp(cam.fov, run ? (wide ? 56 : 66) + (S.dash > 0 ? 13 : (S.speed - 11) * 0.55) : 58, ease(5, dt));
  }
  chaser.say.forEach((g, i) => { g.visible = S.mode === 'caught' ? i === 0 : S.mode === 'run' && S.near > 0 && i === Math.floor(S.pos / 45) % 4; g.rotation.y = S.mode === 'caught' ? Math.PI - 0.4 : 0; g.scale.setScalar(S.mode === 'caught' ? 0.8 : 0.62); g.position.set(S.mode === 'caught' ? 0 : S.lane === 2 ? 0.35 : -0.35, S.mode === 'caught' ? 2.3 : 2.05, 0); });
  sun.position.z = lerp(sun.position.z, run ? 7 : -9, ease(run ? 9 : 5, dt)); root.dataset.mode = S.mode;
  S.shake = Math.max(0, (S.shake || 0) - dt * 1.4); const k = calm ? 0 : S.shake * 0.35;
  cam.position.set(eye.x + (Math.random() - 0.5) * k, eye.y + (Math.random() - 0.5) * k, eye.z); cam.lookAt(look); cam.updateProjectionMatrix();
  const p = dust.geometry.attributes.position; dust.p.forEach((d, i) => { if (d.t <= 0) return; d.t -= dt; if (d.t <= 0) return p.setXYZ(i, 0, -99, 0); d.y -= 12 * dt; p.setXYZ(i, p.getX(i) + d.x * dt, Math.max(0.05, p.getY(i) + d.y * dt), p.getZ(i) + (d.z + (run ? S.speed * 0.5 : 0)) * dt); }); p.needsUpdate = true;
}
let last = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now; if (raw > 1 || S.mode === 'pause') { if (S.mode === 'pause') return; }
  const dt = clamp(raw, 0.001, 0.05);
  if (S.mode === 'run') { const n = Math.ceil(dt * S.speed / 0.5); for (let i = 0; i < n && S.mode === 'run'; i++) step(dt / n); }
  else if (S.mode === 'caught') { S.end += dt; if (S.end > 1.5) finish(); }
  pose(dt); renderer.render(scene, cam);
  // step the picture quality down on phones that cannot keep up
  if (S.mode === 'run' && raw < 0.5) { slow += raw; if (++frames === 60) { if (slow > 60 / 42 && (ratio > 1 || shadowOK)) { if (ratio > 1.25) ratio = Math.max(1, ratio - 0.35); else if (shadowOK) { shadowOK = false; sun.castShadow = false; } else ratio = 1; renderer.setPixelRatio(ratio); resize(); } slow = frames = 0; } }
}

// ---------- screens ----------
function show(id) { ['menu', 'hud', 'over', 'paused'].forEach((n) => { $(n).hidden = !(n === id || (n === 'hud' && id === 'paused')); }); root.dataset.on = id; }
let noteT;
function note(s, big) { const e = $('note'); e.textContent = s; e.className = big ? 'on big' : 'on'; clearTimeout(noteT); noteT = setTimeout(() => { e.className = ''; }, big ? 1700 : 1200); }
let shown = {};
function hud(force) {
  const put = (id, v) => { if (force || shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
  put('dist', num(S.pos)); put('coin', S.got);
  const best = rival && !S.beat ? `친구까지 ${num(Math.max(0, rival - S.pos))}m` : save.best && S.pos < save.best ? `최고까지 ${num(save.best - S.pos)}m` : save.best ? '최고 기록 갱신 중!' : ''; put('goal', best);
  const d = Math.floor(S.pos / W.DAY) % 6, bar = `${d}|${Math.floor(S.pos % W.DAY / 4)}`;
  if (force || shown.bar !== bar) { shown.bar = bar; [...$('week').children].forEach((e, i) => { e.className = i < d ? 'done' : i === d ? 'now' : ''; e.style.setProperty('--p', `${i === d ? S.pos % W.DAY / 4 : i < d ? 100 : 0}%`); }); }
  const pw = [['dash', S.dash / 4], ['magnet', S.magnet / 9], ['shield', S.shield ? 1 : 0]]; pw.forEach(([n, v]) => { const e = $(`p-${n}`); e.hidden = v <= 0; e.style.setProperty('--p', `${v * 100}%`); });
  root.classList.toggle('danger', S.mode === 'run' && S.near > 0 && S.pos > 45); root.classList.toggle('dash', S.dash > 0);
}
const RANKS = [[4800, '👑 전설의 칼퇴왕'], [2400, '🏖️ 주말을 쟁취한 자'], [2000, '🎉 토요일을 밟은 자'], [1600, '🌃 불금 도착'], [1200, '🌇 목요일의 생존자'], [800, '🚇 지하철까지는 탐'], [400, '🏙️ 회사 탈출 성공'], [150, '🐣 복도까지는 나옴'], [0, '🪑 자리에서 일어나다 걸림']];
function finish() {
  const m = Math.floor(S.pos), record = m > save.best; S.mode = 'over';
  root.classList.remove('danger', 'dash');
  if (record) { save.best = m; store.set('run-best', m); }
  if (!S.paid) S.paid = 0; save.coins += S.got - S.paid; S.paid = S.got; store.set('run-coins', save.coins);
  track('game_over', { meters: m });
  $('r-why').textContent = S.why; $('r-m').textContent = num(m); $('r-rank').textContent = RANKS.find((x) => m >= x[0])[1]; $('r-new').hidden = !record;
  const d = Math.floor(m / W.DAY); $('r-day').textContent = `${d >= 6 ? `${Math.floor(d / 6) + 1}주차 ` : ''}${W.DAYS[d % 6]}요일`; $('r-coin').textContent = `+${S.got}`; $('r-best').textContent = `${num(save.best)}m`;
  const v = $('r-vs'); v.hidden = !rival; if (rival) { v.textContent = m > rival ? `🏆 친구를 ${num(m - rival)}m 차이로 이김!` : m === rival ? '🤝 친구랑 똑같음' : `😭 친구한테 ${num(rival - m)}m 차이로 짐`; v.className = m > rival ? 'win' : 'lose'; }
  const can = !S.revived && save.coins >= 30; $('revive').hidden = !can;
  window.SHARE.url = `${window.SHARE.url.split('?')[0]}?m=${m}&s=${seed}`;
  window.SHARE.text = `나 부장님 피해서 ${num(m)}m 도망침 ㅋㅋ (${$('r-day').textContent}까지 버팀) 이겨봐`; window.SHARE.copy = `${window.SHARE.text}\n${window.SHARE.url}`;
  show('over'); $('over').scrollTop = 0; if (record || (rival && m > rival)) snd.fx('buy');
}
function revive() {
  save.coins -= 30; store.set('run-coins', save.coins); snd.fx('power'); S.revived = true; S.mode = 'run'; S.safe = 2; S.near = 0; S.y = S.vy = S.slide = 0; S.from = S.lane; S.speed *= 0.7; S.bossZ = 6; S.intro = 0;
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].z - S.pos < 26) drop(i);
  show('hud'); snd.start(); note('연차 하루 쓰고 다시 출발!');
}
function menu() {
  clear(); Object.assign(S, { mode: 'menu', pos: 0, near: 0, shake: 0, paid: 0 }); hero.visible = true; snd.stop(); show('menu'); shop();
}
function shop() {
  const s = SKINS[skinAt], own = save.own.includes(s.id), can = save.coins >= s.price;
  $('m-name').textContent = s.name; $('m-coin').textContent = num(save.coins); $('m-best').textContent = save.best ? `내 최고 ${num(save.best)}m` : '월요일 사무실에서 토요일 바다까지';
  $('m-vs').hidden = !rival; $('m-vs').textContent = `친구가 ${num(rival)}m 도망침\n똑같은 코스에서 이겨봐!`;
  const b = $('go'); b.className = own ? 'go' : can ? 'go buy' : 'go no'; b.innerHTML = own ? (rival ? '도전 받아주기' : '칼퇴 시작') : can ? `<i class="c"></i>${s.price} 주고 데려오기` : `<i class="c"></i>${s.price - save.coins} 더 필요`;
  $('dots').innerHTML = SKINS.map((x, i) => `<i class="${i === skinAt ? 'on' : ''}${save.own.includes(x.id) ? '' : ' lock'}"></i>`).join('');
}
function turn(d) { snd.unlock(); snd.fx('tap'); skinAt = (skinAt + d + SKINS.length) % SKINS.length; dress(); S.cheer = 0.9; const s = SKINS[skinAt]; if (save.own.includes(s.id)) { save.skin = s.id; store.set('run-skin', s.id); } shop(); }
function main() {
  const s = SKINS[skinAt];
  if (save.own.includes(s.id)) return go();
  snd.unlock(); if (save.coins < s.price) return snd.fx('bump');
  save.coins -= s.price; save.own.push(s.id); save.skin = s.id; store.set('run-coins', save.coins); store.set('run-own', save.own); store.set('run-skin', s.id); snd.fx('buy'); S.cheer = 1.6; shop();
}
function pause(on) { if (on && S.mode === 'run') { S.mode = 'pause'; snd.hush(true); show('paused'); } else if (!on && S.mode === 'pause') { S.mode = 'run'; last = performance.now(); snd.hush(false); show('hud'); } }

function controls() {
  let sx, sy, id = null, done = false;
  const pad = $('hud');
  pad.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); id = e.pointerId; sx = e.clientX; sy = e.clientY; done = false; });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== id || S.mode !== 'run') return; const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'); sx = e.clientX; sy = e.clientY; done = true; $('tip').hidden = true;
  });
  const end = (e) => { if (e.pointerId === id) { if (!done && e.type === 'pointerup' && S.mode === 'run') act('up'); id = null; } };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
  addEventListener('keydown', (e) => {
    if (S.mode === 'run') { if (KEY[e.code]) { e.preventDefault(); if (!e.repeat) { act(KEY[e.code]); $('tip').hidden = true; } } else if (e.code === 'Escape' || e.code === 'KeyP') pause(true); return; }
    if (e.target.closest && e.target.closest('button, a')) return;
    if (S.mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Space')) { e.preventDefault(); pause(false); }
    else if (S.mode === 'menu' && scrollY < 40) { if (e.code === 'ArrowLeft') turn(-1); else if (e.code === 'ArrowRight') turn(1); else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); main(); } }
    else if (S.mode === 'over' && scrollY < 40 && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); again(); }
  });
  const again = () => { S.paid = 0; go(); };
  $('go').onclick = main; $('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('again').onclick = again; $('home').onclick = menu; $('revive').onclick = revive;
  $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('quit').onclick = () => { snd.hush(false); snd.stop(); menu(); };
  document.querySelectorAll('.mute').forEach((b) => { const set = () => document.querySelectorAll('.mute').forEach((x) => { x.textContent = snd.isOn() ? '🔊' : '🔇'; x.setAttribute('aria-label', snd.isOn() ? '소리 끄기' : '소리 켜기'); }); b.onclick = () => { snd.unlock(); snd.toggle(); set(); }; set(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}

async function boot() {
  try { await Promise.race([document.fonts.load('40px Jua', '퇴근'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fall back to the system font */ }
  try { setup(); } catch (e) { $('load').innerHTML = '<b>이 브라우저에서는 3D를 켤 수 없어요</b><span>크롬이나 사파리로 열어 주세요</span>'; throw e; }
  controls(); menu(); if (rival) track('challenge_open');
  pose(0.016); eye.set(0.2, 1.9, -6.4); look.set(0, 1.25, 0); 
  // build every stage while the menu is on screen, so entering a new day never stutters
  const jobs = []; for (let d = 0; d < 6; d++) for (let v = 0; v < 3; v++) jobs.push(() => W.chunk(d, v)); Object.keys(W.THINGS).forEach((n) => jobs.push(() => W.give(n, W.take(n)))); for (let d = 1; d < 6; d++) jobs.push(() => W.gate(d, 1)); Object.keys(W.POWERS).forEach((n) => jobs.push(() => W.power(n)));
  const work = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 7) jobs.shift()(); if (jobs.length) setTimeout(work, 16); else { renderer.initTexture(atlas); root.dataset.ready = '1'; } };
  setTimeout(work, 60);
  $('load').hidden = true; last = performance.now(); requestAnimationFrame(frame);
  if (location.hostname === 'localhost') window.G = { chaserRef: chaser, heroRef: () => hero, sunRef: sun, fin: finish, menu, turn, S, room, cam, hud, rows, coins, act, W, save, renderer, speedAt, chunks, go, step, pose, scene, get seed() { return seed; }, mats: [lit, glow, sign] };
}
boot();
