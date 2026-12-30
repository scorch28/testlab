// All sound is made on the spot with Web Audio, so there is nothing to download.
let ac, out, music, timer, step = 0, next = 0, bpm = 132, on = true, playing = false;
try { on = localStorage.getItem('run-mute') !== '1'; } catch (e) { /* private mode */ }
export const isOn = () => on;
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = on ? 0.5 : 0;
    const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0.34; music.connect(out);
  }
  if (ac.state === 'suspended') ac.resume();
}
export function toggle() { on = !on; try { localStorage.setItem('run-mute', on ? '0' : '1'); } catch (e) { /* private mode */ } if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.02); return on; }
export function hush(q) { if (ac) q ? ac.suspend() : ac.resume(); }
function tone(f, t, len, type, vol, to, dest) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(dest || out); o.start(t); o.stop(t + len + 0.02);
}
let nb;
function noise(t, len, vol, hz, type = 'highpass', dest) {
  if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nb; f.type = type; f.frequency.value = hz; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(dest || out); s.start(t, Math.random() * 0.5, len + 0.02);
}
let coinN = 0, coinT = 0;
const FX = {
  coin(t) { coinN = t - coinT < 0.45 ? Math.min(coinN + 1, 12) : 0; coinT = t; const f = 880 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][coinN] / 12); tone(f, t, 0.08, 'square', 0.1); tone(f * 1.5, t + 0.05, 0.13, 'square', 0.08); },
  jump(t) { tone(300, t, 0.2, 'sine', 0.35, 760); },
  slide(t) { noise(t, 0.28, 0.3, 900, 'bandpass'); },
  lane(t) { noise(t, 0.09, 0.14, 2400, 'bandpass'); },
  bump(t) { tone(170, t, 0.2, 'triangle', 0.6, 60); noise(t, 0.12, 0.35, 500, 'lowpass'); },
  crash(t) { tone(220, t, 0.45, 'sawtooth', 0.4, 45); noise(t, 0.4, 0.6, 900, 'lowpass'); [392, 370, 349, 262].forEach((f, i) => tone(f, t + 0.45 + i * 0.17, i === 3 ? 0.5 : 0.16, 'square', 0.14)); },
  power(t) { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.06, 0.16, 'square', 0.13)); },
  smash(t) { noise(t, 0.25, 0.5, 700, 'lowpass'); tone(500, t, 0.15, 'square', 0.15, 120); },
  day(t) { [659, 784, 988, 1319, 988, 1319].forEach((f, i) => tone(f, t + i * 0.08, 0.2, 'triangle', 0.28)); },
  tap(t) { tone(660, t, 0.06, 'square', 0.1, 880); },
  buy(t) { [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.2, 'triangle', 0.3)); },
};
export function fx(n) { if (ac && ac.state === 'running') FX[n](ac.currentTime + 0.002); }
export function buzz(ms) { if (on && navigator.vibrate) navigator.vibrate(ms); }

// Four chords, bass, plucks and a drum loop. `week` lifts the key a little every time the week restarts.
const ROOT = [0, 7, 9, 5], THIRD = [4, 4, 3, 4], LEAD = [12, -1, 16, 19, -1, 16, 12, -1, 14, -1, 16, 12, -1, 7, 9, -1, 12, 12, -1, 16, -1, 19, 21, 19, 16, -1, 14, -1, 12, -1, -1, -1];
let key = 0;
export function mood(speed, week) { bpm = 126 + Math.min(34, (speed - 11) * 2.4); key = week % 4; }
function play(t, n) {
  const bar = Math.floor(n / 16) % 4, i = n % 16, base = 130.81 * 2 ** (key / 12), hz = (s) => base * 2 ** (s / 12), r = ROOT[bar];
  if (i % 4 === 0) tone(140, t, 0.16, 'sine', 0.9, 45, music);
  if (i % 8 === 4) { noise(t, 0.14, 0.45, 1500, 'highpass', music); tone(210, t, 0.09, 'triangle', 0.35, 120, music); }
  noise(t, i % 4 === 2 ? 0.09 : 0.03, i % 2 ? 0.07 : 0.14, 7500, 'highpass', music);
  if (i % 2 === 0) tone(hz(r - 12 + (i % 8 === 6 ? 12 : 0)), t, 0.17, 'triangle', 0.6, 0, music);
  if (i % 4 === 2) [r, r + THIRD[bar], r + 7].forEach((s) => tone(hz(s + 12), t, 0.12, 'square', 0.07, 0, music));
  const l = LEAD[n % 32]; if (Math.floor(n / 64) % 2 && l >= 0) tone(hz(l + 12), t, 0.16, 'square', 0.13, 0, music);
}
export function start() {
  if (!ac || playing) return; playing = true; step = 0; next = ac.currentTime + 0.05;
  timer = setInterval(() => { if (ac.state !== 'running') return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05; while (next < ac.currentTime + 0.14) { play(next, step++); next += 15 / bpm; } }, 40);
}
export function stop() { clearInterval(timer); playing = false; }
