// Reel covers: node covers.mjs [outDir]. Reads reels/covers.json, writes a 1080x1920 cover for Instagram per entry
// and the 720x960 middle part for the link page into reels/cover/. Keep text inside the middle 1080x1440 (the profile grid crop)
// and away from its top right corner, where Instagram puts the reel icon.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { draw } from './reels/draw.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(ROOT, 'promo-out');
fs.mkdirSync(out, { recursive: true });
const url = (p) => pathToFileURL(path.join(ROOT, p)).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
const tmp = path.join(os.tmpdir(), `cover-${process.pid}.html`);
const only = process.argv.slice(3); // names after outDir: make just those covers
for (const c of JSON.parse(fs.readFileSync(path.join(ROOT, 'reels/covers.json'), 'utf8'))) {
  if (only.length && !only.includes(c.name)) continue;
  fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:P;src:url("${url('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')}") format("woff2");font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;position:relative;overflow:hidden;font-family:P;word-break:keep-all;background:${c.bg || '#000'};color:${c.ink || '#fff'};text-align:center}
.p{position:absolute;inset:0;background:url("${c.img ? url(`reels/${c.img}`) : ''}") ${c.focus || '50% 50%'}/${c.size || 'cover'}}
.t{position:absolute;left:50px;right:50px;top:${c.draw ? 300 : c.img ? 400 : 1040}px;font-size:${c.font || 138}px;font-weight:900;line-height:1.16;letter-spacing:-.04em}
.img .t{paint-order:stroke;-webkit-text-stroke:26px #101014}em{font-style:normal;color:${c.em || '#ffe14d'}}
.e{position:absolute;left:0;right:0;top:470px;font-size:430px;line-height:1.2}
.k{position:absolute;left:0;right:0;top:1400px;font-size:66px;font-weight:800}.k span{background:${c.ink || '#fff'};color:${c.bg};padding:16px 44px;border-radius:99px}
</style><body class="${c.img || c.draw ? 'img' : ''}">${c.draw ? `<svg style="position:absolute;left:0;top:480px;width:1080px;height:1400px" viewBox="0 0 1080 1400"><filter id="wob"><feTurbulence type="fractalNoise" baseFrequency=".014" numOctaves="2" seed="1"/><feDisplacementMap in="SourceGraphic" scale="15" xChannelSelector="R" yChannelSelector="G"/></filter><g filter="url(#wob)">${draw[c.draw].replace('data-move="0 -330', 'transform="translate(0 -60)" data-move="0 -330')}</g></svg>` : c.img ? '<div class="p"></div>' : `<div class="e">${c.emoji}</div>`}<div class="t">${esc(c.text)}</div>${c.tag ? `<div class="k"><span>${esc(c.tag)}</span></div>` : ''}`);
  await pg.goto(pathToFileURL(tmp).href);
  await pg.evaluate(() => document.fonts.ready);
  const f = path.join(out, `${c.name}.jpg`);
  await pg.screenshot({ path: f, type: 'jpeg', quality: 92 });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-vf', 'crop=1080:1440:0:240,scale=720:-1', '-q:v', '4', path.join(ROOT, 'reels/cover', `${c.name}.jpg`)]);
}
fs.rmSync(tmp, { force: true });
await browser.close();
