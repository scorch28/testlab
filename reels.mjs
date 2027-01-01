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
import { draw, shot, husband, wife } from './reels/draw.mjs';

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
  // The opening: a face fills the screen, then it cuts to the chat "a minute ago". The same picture becomes the cover.
  shot(s) {
    sfx.push([at, 'boom'], [at + 0.12, 'boom'], [at + s.sec - 0.12, 'whoosh']);
    return `<div class="zoomer"><svg viewBox="0 0 1080 1920"><g filter="url(#wob)">${shot[s.draw]}</g></svg></div><div class="yell">${s.text.split('\n').map((l) => `<span>${esc(l)}</span>`).join('<br>')}</div>`;
  },
  // One unbroken phone screen: a chat room with a keyboard, as if it was recorded on a phone. See planPhone for the steps.
  phone(s) {
    s.ev.forEach(([t, k]) => sfx.push([at + t, k]));
    const face = (m) => `<svg viewBox="-190 -230 380 390"><g filter="url(#wob)">${m === 'wife' ? wife(0, 0, 1) : husband(m, 0, 0, 1, m === 'scream' ? 'data-shake="8"' : '')}</g></svg>`;
    const rows = s.log.map((m, i) => {
      const first = !m.me && (i === 0 || s.log[i - 1].me), time = `<span class="tm">${m.me ? `<b class="one" data-t="${m.read}">1</b>` : ''}${esc(s.time)}</span>`;
      return el(m.t, m.t === 0 ? 'none' : 'rise', `pm ${m.me ? 'r' : 'l'}`, `${m.me ? '' : `<div class="pa">${first ? face(s.avatar) : ''}</div>`}<div>${first ? `<div class="pn">${esc(s.name)}</div>` : ''}<div class="pr">${m.link ? `<div class="lk"><div class="lt"><b>짠</b>박스</div><div class="lx"><b>${esc(m.link)}</b><span>jjanbox.com</span></div></div>` : m.face ? `<div class="stk">${face(m.face)}</div>` : `<div class="pb">${esc(m.text)}</div>`}${time}</div></div>`);
    }).join('');
    const keys = ['1234567890', 'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', '⇧ㅋㅌㅊㅍㅠㅜㅡ⌫'].map((l) => `<div>${[...l].map((c) => `<i>${c}</i>`).join('')}</div>`).join('');
    const memo = s.memo ? `<div class="memo" data-t="${s.memoAt[0]}" data-end="${s.memoAt[1]}"><div class="paper"><h3>${esc(s.memo.title)}</h3>${s.memo.rows.map((x, i) => `<p class="${i ? '' : 'hot'}">${x.split('|').map((y) => `<span>${esc(y)}</span>`).join('')}</p>`).join('')}<svg class="ring" viewBox="0 0 400 130"><path d="M30 70C20 20 180 4 290 14s110 84 0 100S10 118 34 60" fill="none" stroke="#e0262b" stroke-width="7" stroke-linecap="round"/></svg><h4>${esc(s.memo.out)}</h4><small>${esc(s.memo.note)}</small></div></div>` : '';
    return `<div class="cam" data-cam="${esc(JSON.stringify(s.cam))}"><div class="st"><b>${esc(s.time.replace(/^\D+/, ''))}</b><span>LTE ▂▄▆ <u><i></i></u></span></div><div class="hd"><span>‹</span><b>${esc(s.name)}</b><span>≡</span></div><div class="pl"><div class="roll" data-h="${s.h}">${rows}</div></div><div class="inp pi" data-st="${esc(JSON.stringify(s.st))}"><span class="tx"></span><i></i><b>➤</b></div><div class="kb">${keys}</div>${memo}</div>${s.caps.map(([a, b, x]) => `<div class="cap" data-t="${a}" data-end="${b}">${x.split('\n').map((l) => `<span>${esc(l)}</span>`).join('<br>')}</div>`).join('')}`;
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
// Steps: ["type", text] ["del"] ["wait", sec] ["send"] ["reply", text] ["face", mood] ["link", title] ["memo", sec] ["zoom", scale] ["cap", text]
const JAMO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const strokes = (c) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? [c] : [JAMO[Math.floor(n / 588)], ...(n % 28 ? [String.fromCharCode(0xac00 + n - n % 28)] : []), c]; };
function planPhone(s) {
  let t = s.start ?? 0.4, cur = '', cap = [0, 0, s.cap];
  s.st = [[0, '']]; s.ev = []; s.cam = [[0, 1]]; s.caps = [cap]; s.h = 660;
  s.log = s.before.map(([who, text]) => ({ t: 0, me: who === 'me', text, read: 0 }));
  const unread = () => s.log.forEach((m) => { if (m.me && m.read === undefined) m.read = Math.max(m.t + 0.25, t - 0.35); });
  for (const [k, x] of s.steps) {
    if (k === 'wait') t += x;
    else if (k === 'type') for (const c of x) for (const [i, y] of strokes(c).entries()) { t += 1 / (s.cps || 26); s.st.push([t, cur + y]); if (i === 0) s.ev.push([t, 'key']); if (i === strokes(c).length - 1) cur += c; }
    else if (k === 'del') while (cur) { cur = [...cur].slice(0, -1).join(''); t += 1 / 26; s.st.push([t, cur]); s.ev.push([t, 'key']); }
    else if (k === 'send') { t += 0.1; s.log.push({ t, me: true, text: cur }); s.st.push([t, cur = '']); s.ev.push([t, 'tick']); }
    else if (k === 'reply' || k === 'face') { unread(); s.log.push({ t, [k === 'face' ? 'face' : 'text']: x }); s.ev.push([t, k === 'face' ? 'boom' : 'pop']); }
    else if (k === 'link') { s.log.push({ t, me: true, link: x }); s.ev.push([t, 'ding']); } // the site, sent as a link preview
    else if (k === 'memo') { s.memoAt = [t, t + x]; s.ev.push([t, 'whoosh']); t += x; }
    else if (k === 'zoom') s.cam.push([t, x]);
    else if (k === 'cap') { cap[1] = t; s.caps.push(cap = [t, 0, x]); }
    else throw new Error(`unknown phone step "${k}"`);
  }
  s.log.forEach((m) => { m.read ??= 1e3; });
  s.sec = cap[1] = Math.round((t + (s.hold ?? 1)) * FPS) / FPS;
}
v.scenes.filter((s) => s.type === 'phone').forEach(planPhone);
v.scenes.filter((s) => s.type === 'typing').forEach(planTyping);
const body = v.scenes.map((s) => {
  const h = `<div class="s ${s.type} ${s.theme || ''}"${s.bg ? ` style="background:${s.bg}"` : ''} data-from="${at}" data-to="${at + s.sec}">${scene[s.type](s)}</div>`;
  at += s.sec; return h;
}).join('');
const total = at;

// On Windows the emoji come from this package, so videos made on any machine look alike.
const emoji = path.join(ROOT, 'node_modules/@fontsource/noto-color-emoji/index.css');
const pen = path.join(ROOT, 'node_modules/@fontsource/nanum-pen-script/index.css');
const css = `${fs.existsSync(pen) ? `@import url("${pathToFileURL(pen).href}");` : ''}${fs.existsSync(emoji) ? `@import url("${pathToFileURL(emoji).href}");` : ''}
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
.bar{position:absolute;left:0;top:0;height:12px;background:#ffe14d;z-index:9}${v.scenes.some((s) => s.type === 'phone') ? '.bar{display:none}' : ''}
.zoomer{position:absolute;inset:0}.zoomer svg{width:1080px;height:1920px;display:block;overflow:visible}
.yell{position:absolute;left:0;right:0;top:262px;text-align:center;font-size:124px;font-weight:900;letter-spacing:-.05em;line-height:1.36;transform:rotate(-3deg);color:#101014}.yell span{background:#fff;border:9px solid #101014;border-radius:22px;padding:2px 34px 8px}.yell em{color:#e0162b}
.phone{color:#191919;overflow:hidden}.cam{position:absolute;inset:0;background:#b9cbd9;transform-origin:42% 48%}
.st{position:absolute;left:56px;right:56px;top:26px;display:flex;justify-content:space-between;font-size:34px;font-weight:600}.st u{display:inline-block;width:52px;height:26px;border:3px solid #191919;border-radius:8px;padding:3px;vertical-align:-3px}.st u i{display:block;width:38%;height:100%;background:#191919;border-radius:2px}
.hd{position:absolute;left:40px;right:48px;top:92px;height:100px;display:flex;justify-content:space-between;align-items:center;font-size:44px;font-weight:600}.hd span{font-size:64px;font-weight:400}
.pl{position:absolute;left:30px;right:34px;top:470px;height:660px;overflow:hidden}
.pm{display:flex;gap:18px;margin-bottom:16px;width:max-content;max-width:1000px}.pm.r{margin-left:auto}
.pa{width:96px;flex:none}.pa svg{width:96px;height:96px;background:#fff3c9;border-radius:38px;display:block}.pn{font-size:32px;font-weight:500;margin:0 0 8px;color:#3c4650}
.pr{display:flex;align-items:flex-end;gap:10px}.r .pr{flex-direction:row-reverse}.pb{background:#fff;font-size:50px;font-weight:500;letter-spacing:-.02em;line-height:1.3;border-radius:30px;padding:19px 28px}.r .pb{background:#fee84a}
.tm{font-size:25px;color:#5b6873;white-space:nowrap}.r .tm{text-align:right}.one{display:block;color:#f2c200;font-weight:700;font-size:28px}
.lk{width:600px;border-radius:30px;overflow:hidden;background:#fff}.lt{background:#ffe14d;font-size:92px;font-weight:900;letter-spacing:-.05em;text-align:center;padding:22px 0 26px}.lt b{color:#e0262b}.lx{padding:20px 28px 24px;font-size:42px;line-height:1.35}.lx b{display:block;font-weight:700}.lx span{font-size:34px;color:#6b7680}
.stk svg{width:300px;height:308px;display:block}
.pi{left:0;right:0;top:1150px;border-radius:0;min-height:112px;font-size:48px;font-weight:500;line-height:72px;padding:20px 130px 20px 40px}.pi i{width:4px;height:52px}.pi b{top:12px;right:20px;width:88px;height:88px;font-size:40px;line-height:88px}
.kb{position:absolute;left:0;right:0;top:1262px;bottom:0;background:#d3d6dc;padding:18px 8px}.kb div{display:flex;justify-content:center;gap:10px;margin-bottom:18px}.kb i{font-style:normal;width:96px;height:118px;border-radius:12px;background:#fff;font-size:44px;line-height:118px;text-align:center;box-shadow:0 3px 0 #9a9ea6}
.cap{position:absolute;left:0;right:0;top:232px;text-align:center;z-index:5;font-size:60px;font-weight:700;letter-spacing:-.03em;line-height:1.5}.cap span{background:#fff;color:#111;border-radius:18px;padding:8px 26px;-webkit-box-decoration-break:clone}
.memo{position:absolute;inset:0;background:#0c0c0e;z-index:4}.paper{position:absolute;left:70px;top:430px;width:920px;height:960px;padding:56px 66px;transform:rotate(-2deg);background:repeating-linear-gradient(#fffdf2 0 106px,#c9d8e8 106px 109px);font-family:"Nanum Pen Script",P;color:#26324a}
.paper h3{font-size:104px;font-weight:400;line-height:109px}.paper p{display:flex;justify-content:space-between;font-size:96px;line-height:109px}.paper .hot{color:#d3122a}.paper h4{font-size:92px;font-weight:400;line-height:109px}.paper small{display:block;white-space:nowrap;font-size:48px;line-height:56px;color:#68727f}.ring{position:absolute;right:20px;top:150px;width:440px;height:140px}`;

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
        : fx === 'rise' ? 'translateY(' + (1 - k) * 46 + 'px)'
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
    if (roll) roll.style.top = Math.min(0, (+roll.dataset.h || 1000) - bottom) + 'px';
    s.querySelectorAll('.one').forEach((e) => { e.style.visibility = t - from < +e.dataset.t ? 'inherit' : 'hidden'; });
    s.querySelectorAll('.cap,.memo').forEach((e) => { e.style.display = t - from >= +e.dataset.t - 1e-6 && t - from < +e.dataset.end - 1e-6 ? 'block' : 'none'; });
    const zo = s.querySelector('.zoomer');
    if (zo) { const d = t - from; zo.style.transform = 'scale(' + (1.02 + 0.3 * (1 - ease(Math.min(1, d / 0.18))) + 0.07 * d) + ')'; }
    const cam = s.querySelector('.cam');
    if (cam) { let z = 1; for (const [a, b] of JSON.parse(cam.dataset.cam)) if (a <= t - from + 1e-6) z = b; cam.style.transform = z === 1 ? '' : 'scale(' + z + ')'; }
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
if (v.scenes[0].type === 'shot') {
  const c = path.join(OUT, 'cover'); fs.mkdirSync(c, { recursive: true });
  await pages[0].evaluate((t) => window.seek(t), 0.75);
  await pages[0].screenshot({ path: path.join(c, `${v.name}.jpg`), type: 'jpeg', quality: 92 });
}
const [code] = await done;
await browser.close();
for (const e of ['wav', 'html']) fs.rmSync(`${tmp}.${e}`, { force: true });
clips.forEach((_, i) => fs.rmSync(`${tmp}-f${i}`, { recursive: true, force: true }));
if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
console.log(`${v.name}.mp4  ${total.toFixed(1)}s`);
