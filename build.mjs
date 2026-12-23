// Builds the whole site into docs/ from tests/*.json.
//   node build.mjs            pages + images
//   node build.mjs --no-img   pages only (fast)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'docs');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const withImages = !process.argv.includes('--no-img');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const write = (rel, body) => {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, body);
};

const tests = fs.readdirSync(path.join(ROOT, 'tests'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', f), 'utf8')))
  .sort((a, b) => (a.published < b.published ? 1 : -1));

for (const t of tests) validate(t);

function validate(t) {
  const keys = Object.keys(t.results);
  const fail = (m) => { throw new Error(`[${t.slug}] ${m}`); };
  if (!/^[a-z0-9-]+$/.test(t.slug)) fail('slug must be lowercase letters, digits, hyphens');
  if (t.order.length !== keys.length || t.order.some((k) => !t.results[k])) fail('order must list every result key once');
  t.questions.forEach((q, i) => q.a.forEach((a) => { if (!t.results[a.r]) fail(`question ${i + 1} points to unknown result "${a.r}"`); }));
  keys.forEach((k) => ['good', 'bad'].forEach((f) => { if (!t.results[t.results[k][f]]) fail(`result ${k}.${f} is unknown`); }));
}

function page({ title, desc, url, image, up, body, scripts = '', color, bg }) {
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${bg || '#fff1ee'}">
<link rel="stylesheet" href="${up}assets/style.css">
${color ? `<style>:root{--c:${color};--bg:${bg}}</style>` : ''}
</head>
<body>
<div class="wrap">
<div class="top"><a class="home" href="${up}">${esc(site.name)}</a><span>${esc(site.tagline)}</span></div>
${body}
<footer>재미로 보는 테스트이며 전문적인 진단이 아닙니다.<br>답변은 저장하지 않습니다. © ${esc(site.name)}</footer>
</div>
<div class="toast" id="toast"></div>
${scripts}
</body>
</html>
`;
}

// ---------- hub ----------
function hub() {
  const items = tests.map((t) => `<a href="${t.slug}/">
<div class="e" style="background:${t.bg}">${t.emoji}</div>
<div><b>${esc(t.title)}</b><p>${esc(t.desc)}</p></div></a>`).join('\n');
  write('index.html', page({
    title: `${site.name} | ${site.tagline}`,
    desc: `${site.name}에서 지금 유행하는 테스트를 해보세요. ${tests.map((t) => t.title).join(', ')}`,
    url: `${site.url}/`,
    image: `${site.url}/assets/og.png`,
    up: '',
    body: `<div class="hero"><h1>오늘은 어떤<br>테스트를 해볼까요?</h1><p>${esc(site.tagline)}</p></div>
<div class="list">${items}</div>`,
  }));
}

// ---------- test intro + quiz ----------
function testPage(t) {
  const data = { questions: t.questions, order: t.order };
  const types = t.order.map((k) => `<a href="r/${k}/"><span>${t.results[k].emoji}</span>${esc(t.results[k].name)}</a>`).join('');
  write(`${t.slug}/index.html`, page({
    title: `${t.title} | ${site.name}`,
    desc: t.desc,
    url: `${site.url}/${t.slug}/`,
    image: `${site.url}/${t.slug}/img/cover-og.png`,
    up: '../', color: t.color, bg: t.bg,
    body: `<div class="card" id="intro">
<div class="big">${t.emoji}</div>
<h1>${esc(t.title)}</h1>
<p class="lead">${esc(t.desc)}</p>
<button class="btn" id="start" type="button" style="margin-top:28px">테스트 시작하기</button>
<p class="meta">${t.questions.length}문항 · 약 1분</p>
<h2>결과 유형 ${t.order.length}가지</h2>
<div class="all">${types}</div>
</div>
<div class="card" id="app" hidden></div>`,
    scripts: `<script>window.TEST=${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="../assets/app.js"></script>`,
  }));
}

// ---------- result pages ----------
function resultPage(t, key) {
  const r = t.results[key];
  const url = `${site.url}/${t.slug}/r/${key}/`;
  const pair = (label, k) => `<a href="../${k}/"><small>${label}</small><div class="e">${t.results[k].emoji}</div><b>${esc(t.results[k].name)}</b></a>`;
  const others = tests.filter((x) => x.slug !== t.slug).slice(0, 3)
    .map((x) => `<a href="../../../${x.slug}/"><span>${x.emoji}</span>${esc(x.title)}</a>`).join('');
  const share = { url, title: `${t.title} 결과: ${r.name}`, text: `나는 "${r.name}" ${r.emoji} ${r.tagline}. 너는?` };
  write(`${t.slug}/r/${key}/index.html`, page({
    title: `${r.name} | ${t.title}`,
    desc: `${r.tagline}. ${r.desc}`.slice(0, 150),
    url,
    image: `${site.url}/${t.slug}/img/${key}-og.png`,
    up: '../../../', color: t.color, bg: t.bg,
    body: `<div class="card">
<div class="center"><span class="tag" data-mine hidden>나의 결과</span><span class="tag" data-visitor>${esc(t.title)}</span></div>
<div class="big" style="margin-top:18px">${r.emoji}</div>
<div class="rname">${esc(r.name)}</div>
<div class="rtag">${esc(r.tagline)}</div>
<a class="btn" data-visitor href="../../" style="margin-top:22px">나도 테스트하기</a>
<p class="desc">${esc(r.desc)}</p>
<h2>이런 사람이에요</h2>
<ul class="traits">${r.traits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
<h2>올해의 한마디</h2>
<div class="tip">${esc(r.tip)}</div>
<h2>궁합</h2>
<div class="pair">${pair('잘 맞는 유형', r.good)}${pair('안 맞는 유형', r.bad)}</div>
<div class="share">
<button class="btn" id="share" type="button">결과 공유하기</button>
<button class="btn line" id="copy" type="button">링크 복사</button>
<div class="saves">
<a class="btn ghost" href="../../img/${key}-story.png" download="${t.slug}-${key}-story.png">스토리 이미지</a>
<a class="btn ghost" href="../../img/${key}-sq.png" download="${t.slug}-${key}.png">피드 이미지</a>
</div>
<a class="btn ghost" data-mine hidden href="../../">다시 하기</a>
</div>
${others ? `<h2>다른 테스트</h2><div class="all">${others}</div>` : ''}
</div>`,
    scripts: `<script>window.SHARE=${JSON.stringify(share).replace(/</g, '\\u003c')}</script>
<script src="../../../assets/share.js"></script>`,
  }));
}

// ---------- images ----------
const fontUrl = pathToFileURL(path.join(ROOT, 'node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2')).href;
const host = site.url.replace(/^https?:\/\//, '');

function cardHtml({ w, h, bg, color, kicker, emoji, name, tagline, traits, foot }) {
  const tall = h > w * 1.4;
  const wide = w > h * 1.4;
  const u = wide ? h / 630 : w / 1080; // scale unit
  const px = (n) => `${Math.round(n * u)}px`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:P;src:url("${fontUrl}") format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${w}px;height:${h}px;background:${bg};font-family:P,sans-serif;color:#1c1c1e;display:flex;align-items:center;justify-content:center;word-break:keep-all;overflow:hidden}
.c{width:${wide ? px(1080) : px(920)};${wide ? `height:${px(510)};display:flex;align-items:center;gap:${px(48)};padding:${px(48)} ${px(56)};` : `padding:${px(tall ? 90 : 64)} ${px(64)};text-align:center;`}background:#fff;border-radius:${px(56)};box-shadow:0 ${px(20)} ${px(60)} rgba(0,0,0,.08)}
.k{display:inline-block;font-size:${px(wide ? 24 : 34)};font-weight:700;color:${color};background:${bg};padding:${px(10)} ${px(26)};border-radius:999px}
.e{font-size:${px(wide ? 190 : tall ? 260 : 200)};line-height:1.15;${wide ? 'flex:none' : `margin-top:${px(tall ? 56 : 28)}`}}
.n{font-size:${px(wide ? 64 : 88)};font-weight:900;letter-spacing:-.03em;line-height:1.2;margin-top:${px(wide ? 18 : 20)}}
.t{font-size:${px(wide ? 30 : 40)};font-weight:600;color:#6b6b70;margin-top:${px(14)};line-height:1.4}
.l{list-style:none;margin-top:${px(52)};text-align:left}
.l li{font-size:${px(38)};font-weight:600;background:#f5f5f7;border-radius:${px(24)};padding:${px(26)} ${px(34)};margin-top:${px(18)};line-height:1.35}
.f{position:absolute;left:0;right:0;bottom:${px(wide ? 18 : tall ? 110 : 34)};text-align:center;font-size:${px(wide ? 22 : 32)};font-weight:700;color:${color}}
</style></head><body>
<div class="c">${wide ? `<div class="e">${emoji}</div><div>` : ''}
<span class="k">${esc(kicker)}</span>
${wide ? '' : `<div class="e">${emoji}</div>`}
<div class="n">${esc(name)}</div>
<div class="t">${esc(tagline)}</div>
${traits && tall ? `<ul class="l">${traits.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${wide ? '</div>' : ''}</div>
<div class="f">${esc(foot)}</div>
</body></html>`;
}

async function images() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const tmp = path.join(os.tmpdir(), `testlab-card-${process.pid}.html`);
  const shot = async (rel, opts) => {
    await pg.setViewportSize({ width: opts.w, height: opts.h });
    fs.writeFileSync(tmp, cardHtml(opts));
    await pg.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);
    const p = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    await pg.screenshot({ path: p });
  };
  const sizes = { og: [1200, 630], sq: [1080, 1080], story: [1080, 1920] };
  await shot('assets/og.png', { w: 1200, h: 630, bg: '#fff1ee', color: '#ff5a5f', kicker: host, emoji: '🧪', name: site.name, tagline: site.tagline, foot: '' });
  for (const t of tests) {
    const base = { bg: t.bg, color: t.color };
    await shot(`${t.slug}/img/cover-og.png`, { ...base, w: 1200, h: 630, kicker: `${t.questions.length}문항 · 1분`, emoji: t.emoji, name: t.title, tagline: t.desc, foot: host });
    for (const key of t.order) {
      const r = t.results[key];
      for (const [kind, [w, h]] of Object.entries(sizes)) {
        await shot(`${t.slug}/img/${key}-${kind}.png`, { ...base, w, h, kicker: t.title, emoji: r.emoji, name: r.name, tagline: r.tagline, traits: r.traits, foot: `${host}/${t.slug}` });
      }
    }
  }
  await browser.close();
  fs.rmSync(tmp, { force: true });
}

// ---------- run ----------
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
for (const f of ['style.css', 'app.js', 'share.js']) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(OUT, 'assets', f));
write('.nojekyll', '');
hub();
const urls = [`${site.url}/`];
for (const t of tests) {
  testPage(t);
  urls.push(`${site.url}/${t.slug}/`);
  for (const key of t.order) { resultPage(t, key); urls.push(`${site.url}/${t.slug}/r/${key}/`); }
}
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
if (withImages) await images();
console.log(`built ${tests.length} test(s), ${urls.length} pages${withImages ? ', images rendered' : ''}`);
