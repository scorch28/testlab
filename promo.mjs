// Renders the promo kit (vertical videos + carousel cover) for one test.
//   FFMPEG=/path/to/ffmpeg node promo.mjs <slug> [lang] [outDir]
// Reads tests|tools/<slug>/promo.<lang>.json. Videos have a silent audio track: add music in the app when posting.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const [slug, lang = 'ko', outArg] = process.argv.slice(2);
if (!slug) { console.error('usage: node promo.mjs <slug> [lang] [outDir]'); process.exit(1); }
const OUT = path.resolve(outArg || path.join(ROOT, 'promo-out', slug, lang));
const FPS = 30;
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const dir = fs.existsSync(path.join(ROOT, 'tests', slug)) ? 'tests' : 'tools';
const meta = read(`${dir}/${slug}/meta.json`);
const text = read(`${dir}/${slug}/${lang}.json`);
if (meta.frame) text.questions = read(`frames/${meta.frame}/${lang}.json`).questions;
const promo = read(`${dir}/${slug}/promo.${lang}.json`);
const site = read('site.config.json');
const host = site.url.replace(/^https?:\/\//, '');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/\n/g, '<br>');
const font = (pkg, file) => pathToFileURL(path.join(ROOT, 'node_modules', pkg, 'dist/web/variable/woff2', file)).href;

// Every .a element pops in at data-t seconds after its scene starts.
const a = (t, cls, html) => `<div class="a ${cls}" data-t="${t}">${html}</div>`;
const scene = {
  hook: (s) => a(0, 'emoji', s.emoji) + a(0.1, 'h', esc(s.text)) + (s.sub ? a(0.9, 'sub', esc(s.sub)) : '') + (s.note ? a(1.3, 'note', `※ ${esc(s.note)}`) : ''),
  options: (s) => {
    const q = text.questions[s.question];
    return a(0, 'q', esc(q.q)) + q.a.map((o, i) => a(0.7 + i * 0.9, 'opt', `<b>${i + 1}</b><span>${esc(o)}</span>`)).join('');
  },
  result: (s) => {
    const r = text.results[s.key];
    return `<div class="card">${a(0, 'emoji', meta.results[s.key].emoji)}${a(0.1, 'name', esc(r.name))}${a(0.5, 'sub', esc(r.tagline))}${a(0.95, 'trait', esc(r.traits[0]))}${a(1.25, 'trait', esc(r.traits[2]))}</div>`;
  },
  cta: (s) => a(0, 'emoji', meta.emoji) + a(0.1, 'h', esc(s.text)) + a(0.5, 'sub', esc(s.sub)) + a(0.9, 'btn', esc(s.btn)) + a(1.3, 'url', esc(host)),
};

const css = `
@font-face{font-family:P;src:url("${font('pretendard', 'PretendardVariable.woff2')}") format("woff2");font-weight:100 900}
@font-face{font-family:PJ;src:url("${font('pretendard-jp', 'PretendardJPVariable.woff2')}") format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:${meta.bg};font-family:${lang === 'ja' ? 'PJ,P' : 'P'},sans-serif;color:#1c1c1e;word-break:keep-all;overflow:hidden}
.s{position:absolute;left:80px;width:920px;top:220px;height:1240px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.card{width:100%;background:#fff;border-radius:64px;padding:72px 60px;box-shadow:0 20px 60px rgba(0,0,0,.08)}
.emoji{font-size:240px;line-height:1.15}
.h{font-size:112px;font-weight:900;letter-spacing:-.03em;line-height:1.22;margin-top:28px}
.name{font-size:92px;font-weight:900;letter-spacing:-.03em;line-height:1.2;margin-top:20px;text-wrap:balance}
.sub{font-size:50px;font-weight:600;color:#6b6b70;margin-top:26px;line-height:1.4;text-wrap:balance}
.trait{font-size:44px;font-weight:600;background:#f5f5f7;border-radius:28px;padding:30px 36px;margin-top:26px}
.note{font-size:36px;font-weight:700;color:${meta.color};background:#fff;border-radius:24px;padding:22px 34px;margin-top:56px;line-height:1.45;text-wrap:balance}
.q{font-size:76px;font-weight:900;letter-spacing:-.03em;line-height:1.3;margin-bottom:28px;text-wrap:balance}
.opt{width:100%;display:flex;gap:28px;align-items:center;text-align:left;background:#fff;border-radius:36px;padding:38px 40px;margin-top:26px;font-size:46px;font-weight:700;line-height:1.35;box-shadow:0 10px 30px rgba(0,0,0,.06)}
.opt b{flex:none;width:72px;height:72px;border-radius:50%;background:${meta.color};color:#fff;display:flex;align-items:center;justify-content:center;font-size:40px}
.btn{background:${meta.color};color:#fff;font-size:52px;font-weight:800;border-radius:40px;padding:38px 56px;margin-top:64px}
.url{font-size:38px;font-weight:700;color:${meta.color};margin-top:36px}
.cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}`;

const js = `
window.seek = (t) => {
  document.querySelectorAll('.s').forEach((s) => {
    const from = +s.dataset.from, to = +s.dataset.to;
    const on = t >= from && t < to;
    s.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    s.querySelectorAll('.a').forEach((e) => {
      const p = Math.min(1, Math.max(0, (t - from - e.dataset.t) / 0.32));
      const k = 1 - Math.pow(1 - p, 3);
      e.style.opacity = k;
      e.style.transform = 'translateY(' + (1 - k) * 60 + 'px) scale(' + (0.94 + 0.06 * k) + ')';
    });
  });
};`;

const { chromium } = createRequire(import.meta.url)('playwright');
fs.mkdirSync(OUT, { recursive: true });
const tmp = path.join(os.tmpdir(), `testlab-promo-${process.pid}.html`);
const browser = await chromium.launch();
const pg = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
const load = async (w, h, body) => {
  await pg.setViewportSize({ width: w, height: h });
  fs.writeFileSync(tmp, `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>${css}</style><body>${body}<script>${js}</script></body></html>`);
  await pg.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await pg.evaluate(() => document.fonts.ready);
};

await load(1080, 1080, `<div class="cover"><div class="emoji">${meta.emoji}</div><div class="h">${esc(promo.cover.title)}</div><div class="sub">${esc(promo.cover.sub)}</div></div>`);
await pg.screenshot({ path: path.join(OUT, 'cover-sq.png') });

for (const v of promo.videos) {
  let at = 0;
  const body = v.scenes.map((s) => {
    const html = `<div class="s" data-from="${at}" data-to="${at + s.sec}">${scene[s.type](s)}</div>`;
    at += s.sec;
    return html;
  }).join('');
  await load(1080, 1920, body);
  // Fail loudly if any scene's content spills out of the area kept clear of the apps' own buttons.
  const spill = await pg.evaluate(() => [...document.querySelectorAll('.s')].map((s) => {
    const b = s.getBoundingClientRect();
    return [...s.querySelectorAll('.a')].some((e) => { const r = e.getBoundingClientRect(); return r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.left < b.left - 1 || r.right > b.right + 1; });
  }));
  if (spill.includes(true)) throw new Error(`${v.name}: scene ${spill.indexOf(true) + 1} overflows`);

  const file = path.join(OUT, `${v.name}.mp4`);
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest',
    '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = once(ff, 'close');
  const frames = Math.round(at * FPS);
  for (let i = 0; i < frames; i++) {
    await pg.evaluate((t) => window.seek(t), i / FPS);
    if (!ff.stdin.write(await pg.screenshot({ type: 'jpeg', quality: 95 }))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  console.log(`${v.name}.mp4  ${at.toFixed(1)}s`);
}
await browser.close();
fs.rmSync(tmp, { force: true });
