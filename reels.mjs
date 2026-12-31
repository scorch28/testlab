// Story-style vertical videos with sound effects (promo.mjs makes the plain card videos).
//   node reels.mjs <reels/file.json> [outDir]
// The first frame must already carry the hook: nothing fades in from an empty screen.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { draw, husband, wife } from './reels/draw.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const [file, outArg] = process.argv.slice(2);
if (!file) { console.error('usage: node reels.mjs <reels/file.json> [outDir]'); process.exit(1); }
const v = JSON.parse(fs.readFileSync(file, 'utf8'));
const OUT = path.resolve(outArg || path.join(ROOT, 'promo-out', 'reels'));
fs.mkdirSync(OUT, { recursive: true });
const FPS = 30, W = 1080, H = 1920;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
const font = pathToFileURL(path.join(ROOT, 'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).href;

const tmp = path.join(os.tmpdir(), `reels-${process.pid}`);
const clips = []; // [start time, mono samples]

// The number of the quiz (`slug`) on jjanbox.com/go, shown on the last scene.
const no = v.slug && JSON.parse(fs.readFileSync(path.join(ROOT, 'reels/live.json'), 'utf8')).numbers[v.slug];
if (v.slug && !no) throw new Error(`no number for "${v.slug}" in reels/live.json`);

// *highlight* works within one line only; a pair split over lines would print the stars.
for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n|\\n/)) if ((l.match(/\*/g) || []).length % 2) throw new Error(`Unpaired * in: ${l.trim()}`);

// ---------- scenes ----------
// data-t: seconds after the scene starts; data-fx: how the element arrives (pop | slam | left | right | none)
const sfx = []; // [time, kind]
let at = 0;
const el = (t, fx, cls, html) => `<div class="a ${cls}" data-t="${t}" data-fx="${fx}">${html}</div>`;
const scene = {
  slam(s) {
    sfx.push([at, 'boom']);
    if (s.draw) return `<svg class="dr" viewBox="0 0 1080 1400"><g filter="url(#wob)">${draw[s.draw]}</g></svg><div class="top">${el(0, 'slam', 'big', esc(s.text))}</div>`;
    // With a photo, the text sits at the top and the picture keeps moving in on `focus` (x% y%).
    if (s.img) return `<div class="photo" style="background-image:url('${pathToFileURL(path.join(path.dirname(path.resolve(file)), s.img)).href}');transform-origin:${s.focus}" data-zoom="${s.zoom}"></div><div class="shade ${s.bright ? 'light' : ''}"></div><div class="top">${el(0, 'slam', 'big', esc(s.text))}</div>`;
    return `<div class="mid ${s.theme || ''}">${el(0, 'slam', 'hit', `<div class="face">${s.mood ? `<svg viewBox="-190 -230 380 390"><g filter="url(#wob)">${husband(s.mood, 0, 0, 1, 'data-shake="8"')}</g></svg>` : s.emoji}</div><div class="big">${esc(s.text)}</div>`)}${s.sub ? el(s.subAt ?? 0.5, 'pop', 'sub', esc(s.sub)) : ''}</div>`;
  },
  // A video clip with its own sound. `texts`: [{ t, to, text }], times in seconds from the start of the scene.
  clip(s) {
    const src = path.join(path.dirname(path.resolve(file)), s.clip), dir = `${tmp}-f${clips.length}`;
    fs.mkdirSync(dir);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-t', String(s.sec), '-i', src, '-vf', `fps=${FPS},scale=${W}:${H}:flags=lanczos`, '-q:v', '3', path.join(dir, '%04d.jpg')]);
    const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-t', String(s.sec), '-i', src, '-f', 'f32le', '-ac', '1', '-ar', '44100', '-'], { maxBuffer: 1 << 28 });
    clips.push([at, new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length))]);
    const n = fs.readdirSync(dir).length;
    s.texts.forEach((x) => x.t > 0 && sfx.push([at + x.t, 'pop']));
    return `<img class="film" data-dir="${pathToFileURL(dir).href}" data-n="${n}"><div class="shade light"></div>`
      + s.texts.map((x) => `<div class="a top" data-t="${x.t}" data-end="${x.to}" data-fx="${x.t > 0 ? 'pop' : 'none'}"><div class="big">${esc(x.text)}</div></div>`).join('');
  },
  chat(s) {
    const rows = s.msgs.map((m, i) => {
      const t = m.t; sfx.push([at + t, m.out ? 'boom' : m.stamp ? 'tick' : 'pop']);
      if (m.stamp) return el(t, 'pop', 'stamp', esc(m.stamp));
      if (m.out) return el(t, 'slam', 'out', esc(m.out));
      const p = s.people[m.who];
      return el(t, m.who === s.right ? 'right' : 'left', `msg ${m.who === s.right ? 'r' : 'l'}`,
        `<div class="av">${p.emoji}</div><div><div class="nm">${esc(p.name)}</div><div class="bub" style="background:${p.color}">${esc(m.text)}</div></div>`);
    }).join('');
    return `<div class="banner">${esc(s.banner)}</div><div class="log"><div class="roll">${rows}</div></div>`;
  },
  // A chat where the reply is typed, deleted and typed again. `steps` run one after another:
  // ["type", text] ["del"] ["wait", sec] ["send"] ["reply", text]. The length is worked out by planTyping.
  typing(s) {
    if (s.cut) sfx.push([at, 'boom']);
    s.ev.forEach(([t, k]) => sfx.push([at + t, k]));
    const rows = s.log.map((m) => el(m.t, m.t === 0 ? 'none' : m.me ? 'right' : 'left', `msg ${m.me ? 'r' : 'l'}`,
      `${m.me ? '' : `<div class="av">${v.wife ? `<svg viewBox="-165 -175 330 330"><g filter="url(#wob)">${wife(0, 0, 1)}</g></svg>` : '🐰'}</div>`}<div class="bub" style="background:${m.me ? '#ffe14d' : '#fff'}">${esc(m.text)}</div>`)).join('');
    return `<div class="banner">${esc(s.banner)}</div><div class="log">${rows}</div><div class="inp" data-st="${esc(JSON.stringify(s.st))}"><span class="tx"></span><i></i><b>➤</b></div>`;
  },
  versus(s) {
    sfx.push([at, 'whoosh'], [at + 0.22, 'boom'], [at + 0.95, 'pop'], [at + 1.3, 'pop']);
    const side = (p, fx, c) => `<div class="side ${c}">${el(0, fx, 'face', p.emoji)}${el(0, fx, 'who', esc(p.name))}${el(c === 'x' ? 0.95 : 1.3, 'pop', 'line', esc(p.line))}</div>`;
    return `${el(0, 'none', 'rank', esc(s.rank))}<div class="vs">${side(s.a, 'left', 'x')}${side(s.b, 'right', 'y')}<div class="bolt a" data-t="0.22" data-fx="slam">💥</div></div>`;
  },
  // A checklist the viewer scores themselves on; the real result is on the site.
  check(s) {
    const gap = s.gap ?? 0.8, t0 = s.first ?? 0.5;
    s.items.forEach((_, i) => sfx.push([at + t0 + i * gap, 'pop']));
    const tOut = t0 + s.items.length * gap + 0.2;
    if (s.out) sfx.push([at + tOut, 'boom']);
    const bg = s.img ? `<div class="photo" style="background-image:url('${pathToFileURL(path.join(path.dirname(path.resolve(file)), s.img)).href}');transform-origin:${s.focus || '50% 50%'}" data-zoom="${s.zoom || '1.05 1.15'}"></div><div class="dim"></div>` : '';
    return `${bg}<div class="banner">${esc(s.title)}</div><div class="ck">${s.items.map((x, i) => el(t0 + i * gap, 'left', 'item', `${s.plain ? '' : '<span class="box"></span>'}${x.split('|').map((y) => `<span>${esc(y)}</span>`).join('')}`)).join('')}${s.out ? el(tOut, 'slam', 'out', esc(s.out)) : ''}${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}</div>`;
  },
  end(s) {
    sfx.push([at, 'ding'], [at + 0.8, 'pop']);
    return `<div class="mid">${el(0, 'pop', 'big', esc(s.text))}${el(0.35, 'pop', 'sub', esc(s.sub))}${el(0.8, 'pop', 'btn', no ? `프로필 링크 → ${no}번` : esc(s.btn))}${el(0.8, 'pop', 'url', esc(s.next || 'jjanbox.com'))}</div>`;
  },
};
function planTyping(s) {
  let t = s.start ?? 0.5, cur = s.pre || '';
  s.st = [[0, cur]]; s.ev = []; s.log = [{ t: 0, text: s.ask }];
  for (const [k, x] of s.steps) {
    if (k === 'wait') t += x;
    else if (k === 'type') for (const c of x) { cur += c; t += 1 / (s.cps || 13); s.st.push([t, cur]); s.ev.push([t, 'key']); }
    else if (k === 'del') while (cur) { cur = [...cur].slice(0, -1).join(''); t += 1 / 24; s.st.push([t, cur]); s.ev.push([t, 'key']); }
    else if (k === 'send') { t += 0.12; s.log.push({ t, me: true, text: cur }); s.st.push([t, cur = '']); s.ev.push([t, 'pop']); }
    else if (k === 'reply') { s.log.push({ t, text: x }); s.ev.push([t, 'boom']); }
    else throw new Error(`unknown typing step "${k}"`);
  }
  s.sec = Math.round((t + (s.hold ?? 1.1)) * FPS) / FPS;
}
v.scenes.filter((s) => s.type === 'typing').forEach(planTyping);
const body = v.scenes.map((s) => {
  const h = `<div class="s ${s.type} ${s.theme || ''}"${s.bg ? ` style="background:${s.bg}"` : ''} data-from="${at}" data-to="${at + s.sec}">${scene[s.type](s)}</div>`;
  at += s.sec; return h;
}).join('');
const total = at;

// On Windows the emoji come from this package, so videos made on any machine look alike.
const emoji = path.join(ROOT, 'node_modules/@fontsource/noto-color-emoji/index.css');
const css = `${fs.existsSync(emoji) ? `@import url("${pathToFileURL(emoji).href}");` : ''}
@font-face{font-family:P;src:url("${font}") format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#101014;color:#fff;font-family:P,"Noto Color Emoji",sans-serif;word-break:keep-all;overflow:hidden}
em{font-style:normal;color:#ffe14d}
.s{position:absolute;inset:0;visibility:hidden}
.s.red{background:#e0262b}.s.yellow{background:#ffd91a;color:#101014}.yellow em{color:#e0162b}.yellow .sub{color:#3a3a10}.s.red .sub{color:#fff}
.yellow .btn{background:#101014;color:#ffd91a}.yellow .url{color:#101014}
.mid{position:absolute;left:70px;right:70px;top:230px;height:1230px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.face{font-size:300px;line-height:1.15}
.big{font-size:132px;font-weight:900;letter-spacing:-.04em;line-height:1.2;margin-top:24px}
.sub{font-size:60px;font-weight:700;color:#c9c9d2;margin-top:36px;line-height:1.4}
.end .sub{font-size:74px;font-weight:800;color:#101014}
.btn{background:#ffe14d;color:#101014;font-size:60px;font-weight:900;border-radius:44px;padding:42px 60px;margin-top:70px}
.url{font-size:44px;font-weight:800;color:#ffe14d;margin-top:34px}
.banner{position:absolute;left:0;right:0;top:210px;text-align:center;font-size:84px;font-weight:900;letter-spacing:-.04em;line-height:1.25;z-index:2}
.film{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.photo{position:absolute;inset:0;background-size:cover;background-position:center}.shade{position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.72),rgba(0,0,0,.45) 38%,transparent 55%)}
.shade.light{background:linear-gradient(rgba(0,0,0,.28),transparent 40%)}
.top .big{-webkit-text-stroke:22px #101014;paint-order:stroke fill}
.top{position:absolute;left:40px;right:40px;top:300px;text-align:center}.top .big{margin:0;text-shadow:0 6px 30px rgba(0,0,0,.6)}
.log{position:absolute;left:50px;right:50px;top:470px;height:1010px;overflow:hidden}
.roll{position:absolute;left:0;right:0;top:0}
.msg{display:flex;gap:22px;align-items:flex-start;margin-bottom:30px;width:max-content;max-width:860px}
.msg.r{flex-direction:row-reverse;margin-left:auto;text-align:right}
.av{font-size:100px;line-height:1.1;flex:none}
.nm{font-size:34px;font-weight:700;color:#9a9aa6;margin-bottom:10px}
.bub{display:inline-block;color:#101014;font-size:58px;font-weight:800;line-height:1.35;border-radius:38px;padding:26px 36px;text-align:left}
.inp{position:absolute;left:50px;right:50px;top:1440px;min-height:128px;background:#fff;color:#101014;border-radius:64px;padding:26px 140px 26px 48px;font-size:58px;font-weight:800;line-height:76px;white-space:nowrap}
.inp i{display:inline-block;width:6px;height:62px;background:#2563eb;vertical-align:-10px;margin-left:4px}
.inp b{position:absolute;right:18px;top:16px;width:96px;height:96px;border-radius:50%;background:#ffe14d;font-size:50px;line-height:96px;text-align:center}
.typing{color:#101014}.typing em{color:#d3122a}.typing .msg{margin-bottom:26px}.typing .log{top:470px;height:950px}.typing .bub{font-size:66px}.typing .av{font-size:120px}
.stamp{width:max-content;margin:0 auto 34px;font-size:40px;font-weight:700;color:#c9c9d2;background:#26262e;border-radius:30px;padding:14px 34px}
.out{width:max-content;margin:20px auto 0;font-size:66px;font-weight:900;background:#ff3b3b;border-radius:30px;padding:28px 48px}
.rank{position:absolute;left:0;right:0;top:215px;text-align:center;font-size:96px;font-weight:900;letter-spacing:-.04em}
.vs{position:absolute;left:0;right:0;top:390px;height:1060px;display:flex}
.side{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 30px}
.x{background:#e5383b}.y{background:#2563eb}
.side .face{font-size:280px}
.who{font-size:74px;font-weight:900;letter-spacing:-.03em;margin-top:16px}
.line{background:#fff;color:#101014;font-size:56px;font-weight:900;line-height:1.3;border-radius:34px;padding:30px 30px;margin-top:44px}
.bolt{position:absolute;left:50%;top:14%;margin-left:-110px;font-size:190px}
.tag{position:absolute;left:50%;top:1500px;transform:translateX(-50%);white-space:nowrap;font-size:36px;font-weight:700;color:#fff;background:rgba(0,0,0,.6);border-radius:24px;padding:12px 28px}
.ser{position:absolute;left:50%;top:120px;transform:translateX(-50%);z-index:9;white-space:nowrap;font-size:40px;font-weight:800;color:#fff;background:#101014;border-radius:30px;padding:12px 32px}
.face svg{width:520px;height:530px;display:block;margin:0 auto}.dr{position:absolute;left:0;top:500px;width:1080px;height:1400px;overflow:visible}.av svg{width:130px;height:130px;display:block}
.dim{position:absolute;inset:0;background:rgba(10,10,14,.74)}
.check .banner{top:285px}
.ck{position:absolute;left:60px;right:60px;top:575px}
.item{display:flex;align-items:center;gap:28px;background:#fff;color:#101014;font-size:58px;font-weight:800;letter-spacing:-.03em;border-radius:34px;padding:30px 36px;margin-bottom:26px}
.item span+span:last-child:not(.box+span){margin-left:auto;color:#e0162b}
.note{margin-top:34px;text-align:center;font-size:38px;font-weight:600;color:#e6e6ec}
.box{flex:none;width:62px;height:62px;border:7px solid #101014;border-radius:14px}
.s.end{z-index:8}.pin{z-index:7}
.pin{position:absolute;left:50%;top:1496px;transform:translateX(-50%);white-space:nowrap;font-size:52px;font-weight:900;color:#101014;background:#ffe14d;border:6px solid #101014;border-radius:40px;padding:18px 40px}
.bar{position:absolute;left:0;top:0;height:12px;background:#ffe14d;z-index:9}`;

const js = `
const ease = (p) => 1 - Math.pow(1 - p, 3);
window.seek = async (t) => {
  const wait = [];
  document.querySelector('.bar').style.width = (t / ${total} * 100) + '%';
  document.getElementById('tb').setAttribute('seed', Math.floor(t * 7) % 3 + 1); // the lines are redrawn 7 times a second
  document.querySelectorAll('.s').forEach((s) => {
    const from = +s.dataset.from, on = t >= from - 1e-6 && t < +s.dataset.to - 1e-6;
    s.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    let shake = 0, bottom = 0;
    s.querySelectorAll('.a').forEach((e) => {
      const d = t - from - e.dataset.t, fx = e.dataset.fx;
      const p = Math.min(1, Math.max(0, d / (fx === 'slam' ? 0.16 : 0.22))), k = ease(p);
      const shown = d >= -1e-6 && !(t - from >= +e.dataset.end);
      e.style.opacity = shown ? 1 : 0;
      if (shown) bottom = Math.max(bottom, e.offsetTop + e.offsetHeight);
      if (shown && fx === 'slam' && d < 0.45) shake = Math.max(shake, 1 - d / 0.45);
      e.style.transform = fx === 'slam' ? 'scale(' + (1 + (e.closest('.top') ? 0.05 : 0.22) * (1 - k)) + ')'
        : fx === 'left' ? 'translateX(' + (k - 1) * 420 + 'px)'
        : fx === 'right' ? 'translateX(' + (1 - k) * 420 + 'px)'
        : fx === 'pop' ? 'scale(' + (0.7 + 0.3 * k + 0.08 * Math.sin(p * Math.PI)) + ')' : '';
    });
    s.style.transform = 'translate(' + Math.sin(t * 95) * 16 * shake + 'px,' + Math.cos(t * 80) * 12 * shake + 'px)';
    s.querySelectorAll('[data-move]').forEach((e) => { const [x0, y0, x1, y1, t0, t1] = e.dataset.move.split(' ').map(Number), p = Math.min(1, Math.max(0, (t - from - t0) / (t1 - t0))) ** 2; e.setAttribute('transform', 'translate(' + (x0 + (x1 - x0) * p) + ' ' + (y0 + (y1 - y0) * p) + ')'); });
    s.querySelectorAll('[data-shake]').forEach((e) => { const k = +e.dataset.shake, i = Math.floor(t * 15); e.setAttribute('transform', 'translate(' + Math.sin(i * 9.1) * k + ' ' + Math.cos(i * 7.3) * k + ')'); });
    const film = s.querySelector('.film');
    if (film) { film.src = film.dataset.dir + '/' + String(Math.min(+film.dataset.n, Math.floor((t - from) * ${FPS} + 1e-6) + 1)).padStart(4, '0') + '.jpg'; wait.push(film.decode()); }
    const ph = s.querySelector('.photo');
    if (ph) { const [z0, z1] = ph.dataset.zoom.split(' ').map(Number), d = t - from; ph.style.transform = 'scale(' + (z0 + (z1 - z0) * d / (+s.dataset.to - from) + 0.12 * (1 - ease(Math.min(1, d / 0.2)))) + ')'; }
    const inp = s.querySelector('.inp');
    if (inp) { let x = ''; for (const [a, b] of JSON.parse(inp.dataset.st)) if (a <= t - from + 1e-6) x = b; inp.firstChild.textContent = x; }
    const roll = s.querySelector('.roll');
    if (roll) roll.style.top = Math.min(0, 1000 - bottom) + 'px';
  });
  await Promise.all(wait);
};`;

// ---------- sound: made from scratch, so there is nothing to license ----------
const SR = 44100, buf = new Float32Array(Math.ceil(total * SR));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const add = (t0, len, fn) => { const s = Math.round(t0 * SR); for (let i = 0; i < len * SR && s + i < buf.length; i++) buf[s + i] += fn(i / SR); };
const TAU = Math.PI * 2;
const kinds = {
  boom: (t) => { add(t, 0.7, (x) => 0.85 * Math.sin(TAU * (45 * x + 9 * (1 - Math.exp(-x * 14)))) * Math.exp(-x * 6)); add(t, 0.12, (x) => 0.35 * rnd() * Math.exp(-x * 40)); },
  pop: (t) => add(t, 0.12, (x) => 0.45 * Math.sin(TAU * (520 * x + 2600 * x * x)) * Math.exp(-x * 32)),
  key: (t) => add(t, 0.03, (x) => 0.16 * rnd() * Math.exp(-x * 160)),
  tick: (t) => add(t, 0.05, (x) => 0.4 * Math.sin(TAU * 1800 * x) * Math.exp(-x * 90)),
  ding: (t) => [880, 1318.5].forEach((f, i) => add(t + i * 0.09, 0.8, (x) => 0.3 * Math.sin(TAU * f * x) * Math.exp(-x * 5))),
  whoosh: (t) => { let y = 0; add(t, 0.24, (x) => { y += 0.25 * (rnd() - y); return 0.9 * y * Math.sin(Math.PI * x / 0.24); }); },
};
sfx.forEach(([t, k]) => kinds[k](t));
clips.forEach(([t, pcm]) => { const s = Math.round(t * SR); for (let i = 0; i < pcm.length && s + i < buf.length; i++) buf[s + i] += pcm[i]; });
if (v.beat) for (let t = 0, i = 0; t < total; t += 60 / v.beat / 2, i++) {
  if (i % 2 === 0) add(t, 0.22, (x) => 0.3 * Math.sin(TAU * (50 * x + 4 * (1 - Math.exp(-x * 30)))) * Math.exp(-x * 14));
  add(t, 0.04, (x) => 0.06 * rnd() * Math.exp(-x * 90));
}
const wav = Buffer.alloc(44 + buf.length * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + buf.length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(buf.length * 2, 40);
buf.forEach((x, i) => wav.writeInt16LE(Math.round(Math.tanh(x) * 30000), 44 + i * 2));

// ---------- render ----------
fs.writeFileSync(`${tmp}.wav`, wav);
fs.writeFileSync(`${tmp}.html`, `<!doctype html><html lang="ko"><meta charset="utf-8"><style>${css}</style><body><svg width="0" height="0" style="position:absolute"><filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence id="tb" type="fractalNoise" baseFrequency=".014" numOctaves="2"/><feDisplacementMap in="SourceGraphic" scale="15" xChannelSelector="R" yChannelSelector="G"/></filter></svg>${body}${v.series ? `<div class="ser">${esc(v.series)}</div>` : ''}${v.tag ? `<div class="tag">${esc(v.tag)}</div>` : ''}${v.pin ? `<div class="pin">${esc(v.pin)}</div>` : ''}<div class="bar"></div><script>${js}</script></body></html>`);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const frames = Math.round(total * FPS), N = 4;
const pages = await Promise.all(Array.from({ length: N }, async () => {
  const p = await browser.newPage({ viewport: { width: W, height: H } });
  await p.goto(pathToFileURL(`${tmp}.html`).href); await p.evaluate(() => document.fonts.ready); return p;
}));
const wide = await pages[0].evaluate((W) => [...document.querySelectorAll('.a')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > W; }).map((e) => e.textContent), W);
if (wide.length) throw new Error('wider than the screen: ' + wide.join(' | '));
const mp4 = path.join(OUT, `${v.name}.mp4`);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', `${tmp}.wav`,
  '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = once(ff, 'close');
for (let i = 0; i < frames; i += N) {
  const shots = await Promise.all(pages.map(async (p, j) => { if (i + j >= frames) return null; await p.evaluate((t) => window.seek(t), (i + j) / FPS); return p.screenshot({ type: 'jpeg', quality: 92 }); }));
  for (const b of shots) if (b && !ff.stdin.write(b)) await once(ff.stdin, 'drain');
}
ff.stdin.end();
const [code] = await done;
await browser.close();
for (const e of ['wav', 'html']) fs.rmSync(`${tmp}.${e}`, { force: true });
clips.forEach((_, i) => fs.rmSync(`${tmp}-f${i}`, { recursive: true, force: true }));
if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
console.log(`${v.name}.mp4  ${total.toFixed(1)}s`);
