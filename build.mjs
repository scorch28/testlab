// Builds the whole site into docs/ from tests/<slug>/ (quizzes), tools/<slug>/ (calculators) and pages/ (about, privacy, contact).
//   node build.mjs            pages + images
//   node build.mjs --no-img   pages only (fast)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'docs');
const readJson = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8'));
const site = readJson('site.config.json');
const UI = readJson('src', 'ui.json');
const withImages = !process.argv.includes('--no-img');
const onlyNew = process.argv.includes('--new-img');
// Small scripts are inlined so a tap never lands before its handler has loaded.
const inline = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').replace(/<\/script/gi, '<\\/script');

// Languages in site.build are published. The texts of the other languages stay in the source folders.
const LANGS = site.build;
const DEF = site.defaultLang;
const origin = new URL(site.url).origin;
const base = new URL(site.url).pathname.replace(/\/$/, ''); // "" on a root domain, "/testlab" on a project site
const host = site.url.replace(/^https?:\/\//, '');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const pre = (lang) => (lang === DEF ? '' : `${lang}/`);
const href = (lang, rel) => `${base}/${pre(lang)}${rel}`; // site-absolute path
const abs = (lang, rel) => origin + href(lang, rel);
const write = (rel, body) => {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, body);
};

// ---------- load content ----------
const load = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => {
    const meta = readJson(dir, d.name, 'meta.json');
    const text = {};
    for (const l of LANGS) {
      const f = path.join(ROOT, dir, d.name, `${l}.json`);
      if (fs.existsSync(f)) text[l] = JSON.parse(fs.readFileSync(f, 'utf8'));
    }
    // A quiz with a `frame` shares its questions and answers with the others in frames/<frame>/ (e.g. one per country).
    if (meta.frame) {
      Object.assign(meta, readJson('frames', meta.frame, 'meta.json'));
      for (const l of Object.keys(text)) text[l].questions = readJson('frames', meta.frame, `${l}.json`).questions;
    }
    return { ...meta, dir, text, langs: LANGS.filter((l) => text[l]) };
  });
const byRank = (a, b) => a.rank - b.rank;
// Only the slugs in site.publish go out. The quizzes, the game and the map stay in the source folders.
const live = (c) => site.publish.includes(c.slug);
const tests = load('tests').filter(live).sort(byRank);
const tools = load('tools').filter(live).sort(byRank);
const contents = [...tests, ...tools].sort(byRank);
const PAGES = ['about', 'privacy', ...(site.contact ? ['contact'] : [])];

for (const c of contents) {
  const fail = (m) => { throw new Error(`[${c.slug}] ${m}`); };
  if (!/^[a-z0-9-]+$/.test(c.slug)) fail('slug must be lowercase letters, digits, hyphens');
  if ([...LANGS, 'assets', 'about', 'privacy', 'contact', 'go'].includes(c.slug)) fail('slug collides with a reserved folder name');
  if (contents.filter((o) => o.slug === c.slug).length > 1) fail('duplicate slug');
  if (!c.text[DEF]) fail(`missing ${DEF}.json`);
  if (!c.game && (!c.sources || !c.sources.length)) fail('sources are required');
  for (const l of c.langs) if (!c.text[l].cite || (!c.game && !c.text[l].basis) || !c.text[l].guide) fail(`${l}: cite, basis and guide are required`);
}
for (const t of tests) validate(t);

function validate(t) {
  const keys = Object.keys(t.results);
  const fail = (m) => { throw new Error(`[${t.slug}] ${m}`); };
  if (t.order.length !== keys.length || t.order.some((k) => !t.results[k])) fail('order must list every result key once');
  if (t.bands) {
    if (t.bands.some(([, k]) => !t.results[k]) || t.bands.at(-1)[0] > 0) fail('bands must name known results and end at 0');
    if (t.answers.flat().some((n) => !Number.isFinite(n))) fail('answers must be numbers when bands are used');
  } else t.answers.forEach((row, i) => row.forEach((r) => { if (!t.results[r.replace(/!$/, '')]) fail(`answers[${i}] points to unknown result "${r}"`); }));
  if (keys.some((k) => t.results[k].good)) keys.forEach((k) => ['good', 'bad'].forEach((f) => { if (!t.results[t.results[k][f]]) fail(`result ${k}.${f} is unknown`); }));
  for (const l of t.langs) {
    const x = t.text[l];
    if (x.questions.length !== t.answers.length) fail(`${l}: ${x.questions.length} questions, expected ${t.answers.length}`);
    x.questions.forEach((q, i) => { if (q.a.length !== t.answers[i].length) fail(`${l}: question ${i + 1} has ${q.a.length} answers, expected ${t.answers[i].length}`); });
    keys.forEach((k) => {
      const r = x.results[k];
      if (!r) fail(`${l}: missing result "${k}"`);
      ['name', 'tagline', 'desc', 'traits', 'tip'].forEach((f) => { if (!r[f]) fail(`${l}: result ${k} has no ${f}`); });
    });
  }
}

// ---------- analytics ----------
// Counts visits on the live host only, so local previews stay out of the numbers.
const ga = site.ga ? `<script>if(location.hostname===${JSON.stringify(new URL(site.url).hostname)}){var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${site.ga}';document.head.appendChild(g);window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${site.ga}');window.track=function(n,p){gtag('event',n,p||{})}}</script>` : '';

// ---------- ads ----------
// AdSense ownership check and Auto ads. Where ads appear is set in the AdSense console, not here.
const ads = site.adsense ? `<meta name="google-adsense-account" content="ca-${site.adsense}">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${site.adsense}" crossorigin="anonymous"></script>` : '';

// ---------- page shell ----------
// rel: path under the language root ("", "slug/", "slug/r/key/"); langs: languages this page exists in.
// Search engines and ads get one clear subject: money pages in Korean, with real text on each of them. Quizzes, games, result
// pages and translations still work for people who have the link, but they are short, and together they read as thin content.
const OPEN = ['car-tax-2027', 'car-loan', 'car-salary', 'money-rank', 'leave-2027', 'about', 'privacy', 'contact'];
const shown = (lang, rel) => lang === DEF && (rel === '' || rel.startsWith('read/') || OPEN.includes(rel.replace(/\/$/, '')));
function page({ lang, langs, rel, title, desc, image, body, scripts = '', color, bg, plain, head = '', bodyClass, before = '' }) {
  plain = plain || !shown(lang, rel);
  const s = site.langs[lang];
  const u = UI[lang];
  const alt = Object.fromEntries(langs.map((l) => [l, href(l, rel)]));
  const xdef = langs.includes(site.fallbackLang) ? site.fallbackLang : DEF;
  const switcher = plain && langs.length > 1
    ? `<div class="langs">${langs.map((l) => `<a href="${alt[l]}" data-lang="${l}" hreflang="${l}"${l === lang ? ' class="on"' : ''}>${esc(site.langs[l].label)}</a>`).join('')}</div>`
    : '';
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<script>window.LANGS=${json({ cur: lang, fallback: site.fallbackLang, alt })}</script>
<script src="${base}/assets/lang.js"></script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${abs(lang, rel)}">
${plain ? '' : `${langs.filter((l) => shown(l, rel)).map((l) => `<link rel="alternate" hreflang="${l}" href="${abs(l, rel)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${abs(xdef, rel)}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(s.name)}">
<meta property="og:locale" content="${lang}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(lang, rel)}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${bg || '#fff1ee'}">
<link rel="stylesheet" href="${base}/assets/style.css">
${ga}
${plain ? '<meta name="robots" content="noindex">' : ads}
${color ? `<style>:root{--c:${color};--bg:${bg}}</style>` : ''}
${head}
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
${before}<div class="wrap">
<div class="top"><a class="home" href="${href(lang, '')}">${esc(s.name)}</a><span>${esc(s.tagline)}</span></div>
${plain ? '' : menu(lang)}
${body}
${switcher}
<footer>${shown(lang, rel) ? u.footer : u.footerFun || u.footer}<br>${PAGES.map((p) => `<a href="${href(lang, `${p}/`)}">${u[p]}</a>`).join('')}<br>© ${esc(s.name)}</footer>
</div>
<div class="toast" id="toast"></div>
${scripts}
</body>
</html>
`;
}

// ---------- shared blocks ----------
const citeLine = (c, lang) => `<p class="cite"><a href="#src">※ ${esc(c.text[lang].cite)}</a></p>`;
const sourceBox = (c, lang) => `<div class="src" id="src"><b>${UI[lang].src}</b><p>${esc(c.text[lang].basis)}</p>${(c.text[lang].sources || c.sources).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('')}</div>`;
// Answers written out as plain HTML: a calculator that only answers after a tap is empty to search engines and AI assistants.
const table = (t) => `<div class="tw${t.head.length > 3 ? ' many' : ''}"><table><thead><tr>${t.head.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => i ? `<td>${esc(x).replace(' · ', '<br>')}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>${t.note ? `<p class="tn">${esc(t.note)}</p>` : ''}`;
const readCard = (c, lang) => `<div class="card read">${c.text[lang].guide.map((g) => `<h2>${esc(g.h)}</h2>${g.p.map((p) => `<p>${esc(p)}</p>`).join('')}${g.table ? table(g.table) : ''}`).join('')}
${lang === DEF ? articles.filter((x) => x.tool === c.slug).map((x) => `<div class="all"><a href="${href(DEF, `read/${x.slug}/`)}"><span>${x.emoji}</span>${esc(x.title)}</a></div>`).join('') : ''}${c.updated ? `<p class="upd">마지막으로 고친 날: <time datetime="${c.updated}">${c.updated.replace(/-0?/g, '.')}</time></p>` : ''}${sourceBox(c, lang)}</div>`;
function othersList(slug, lang) {
  // Money pages lead only to money pages; quizzes only to quizzes.
  const list = contents.filter((o) => o.slug !== slug && o.text[lang] && OPEN.includes(o.slug) === OPEN.includes(slug));
  const at = contents.findIndex((o) => o.slug === slug);
  const next = [...list.filter((o) => contents.indexOf(o) > at), ...list.filter((o) => contents.indexOf(o) < at)].slice(0, 3);
  return next.length ? `<h2>${UI[lang].others}</h2><div class="all">${next.map((o) => `<a href="${href(lang, `${o.slug}/`)}"><span>${o.emoji}</span>${esc(o.text[lang].title)}</a>`).join('')}</div>` : '';
}

// ---------- articles ----------
// articles/<slug>.json: long Korean pieces built on our own calculations. `tool` is the calculator behind the numbers.
const articles = fs.existsSync(path.join(ROOT, 'articles')) ? fs.readdirSync(path.join(ROOT, 'articles')).filter((f) => f.endsWith('.json')).map((f) => readJson('articles', f)).sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug)) : [];
const day = (d) => d.replace(/-0?/g, '.');
const bars = (b) => { const top = Math.max(...b.rows.map((r) => r[1])); return `<figure class="bars"><figcaption>${esc(b.title)}</figcaption>${b.rows.map(([n, v]) => `<div><span>${esc(n)}</span><i style="width:${Math.round(v / top * 100)}%"></i><b>${v.toLocaleString('ko-KR')}${esc(b.unit)}</b></div>`).join('')}</figure>`; };
function articlePage(a) {
  const rel = `read/${a.slug}/`, c = contents.find((x) => x.slug === a.tool), name = site.langs[DEF].name, rest = articles.filter((x) => x !== a).slice(0, 4);
  if (!c || !a.sources.length || a.sections.length < 3) throw new Error(`[articles/${a.slug}] needs a tool, sources and at least three sections`);
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.desc, url: abs(DEF, rel), inLanguage: DEF, datePublished: a.published, dateModified: a.updated, author: { '@type': 'Organization', name, url: abs(DEF, 'about/') }, publisher: { '@type': 'Organization', name, url: abs(DEF, '') } };
  write(`${rel}index.html`, page({
    lang: DEF, langs: [DEF], rel, title: `${a.seoTitle || a.title} | ${name}`, desc: a.desc, image: `${origin}${base}/assets/og-${DEF}.png`, color: c.color, bg: c.bg,
    body: `<article class="card read doc"><h1>${esc(a.title)}</h1>
<p class="upd">글: <a href="${href(DEF, 'about/')}">${esc(name)}</a> · 쓴 날 <time datetime="${a.published}">${day(a.published)}</time>${a.updated !== a.published ? ` · 고친 날 <time datetime="${a.updated}">${day(a.updated)}</time>` : ''}</p>
<p><b>${esc(a.lead)}</b></p>
${a.sections.map((g) => `<h2>${esc(g.h)}</h2>${g.p.map((x) => `<p>${esc(x)}</p>`).join('')}${g.bars ? bars(g.bars) : ''}${g.table ? table(g.table) : ''}`).join('\n')}
<h2>내 경우는 얼마일까요?</h2><div class="all"><a href="${href(DEF, `${c.slug}/`)}"><span>${c.emoji}</span>${esc(c.text[DEF].title)}</a></div>
<div class="src" id="src"><b>${UI[DEF].src}</b><p>숫자는 아래 자료의 계산식으로 짠박스가 직접 계산했습니다. 글과 계산 코드를 만들 때 AI 도구의 도움을 받았습니다. 틀린 곳을 찾으면 문의로 알려주세요. 확인하고 고치겠습니다.</p>${a.sources.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join('')}</div>
${rest.length ? `<h2>다른 글</h2><div class="all">${rest.map((x) => `<a href="${href(DEF, `read/${x.slug}/`)}"><span>${x.emoji}</span>${esc(x.title)}</a>`).join('')}</div>` : ''}</article>
<script type="application/ld+json">${json(ld)}</script>`,
  }));
  return abs(DEF, rel);
}

// The menu on every page and the sections of the home page (Korean only).
const GROUPS = [
  ['money', '계산기', ['car-tax-2027', 'car-loan', 'car-salary', 'money-rank', 'leave-2027']],
];
const groups = (lang) => lang === DEF ? GROUPS.map(([id, name, slugs]) => [id, name, slugs.map((x) => contents.find((c) => c.slug === x)).filter(Boolean)]) : [];
function menu(lang) { const g = groups(lang); return g.length ? `<nav class="menu">${lang === DEF && articles.length ? `<a href="${href(lang, '')}#read">읽을거리</a>` : ''}${g.map(([id, name]) => `<a href="${href(lang, '')}#${id}">${esc(name)}</a>`).join('')}</nav>` : ''; }

// ---------- hub ----------
function hub(lang) {
  const s = site.langs[lang];
  const u = UI[lang];
  const mine = contents.filter((t) => t.text[lang] && OPEN.includes(t.slug));
  const item = (t) => `<a href="${href(lang, `${t.slug}/`)}">
<div class="e" style="background:${t.bg}">${t.emoji}</div>
<div><b>${esc(t.text[lang].title)}</b><p>${esc(t.text[lang].desc)}</p><small>※ ${esc(t.text[lang].cite)}</small></div></a>`;
  const g = groups(lang);
  const lost = g.length ? mine.filter((t) => !g.some((x) => x[2].includes(t))) : [];
  if (lost.length) throw new Error(`[GROUPS] not in any section: ${lost.map((t) => t.slug)}`);
  const list = (a) => `<div class="list">${a.map(item).join('\n')}</div>`;
  write(`${pre(lang)}index.html`, page({
    lang, langs: LANGS, rel: '',
    title: `${s.name} | ${s.tagline}`,
    desc: fill(u.hubDesc, { name: s.name }),
    image: `${origin}${base}/assets/og-${lang}.png`,
    body: `<div class="hero"><h1>${u.hero}</h1><p>${esc(s.tagline)}</p></div>
${lang === DEF && articles.length ? `<h2 id="read">읽을거리</h2><div class="list">${articles.map((x) => `<a href="${href(lang, `read/${x.slug}/`)}">
<div class="e" style="background:#fff6e0">${x.emoji}</div>
<div><b>${esc(x.title)}</b><p>${esc(x.desc)}</p></div></a>`).join('\n')}</div>` : ''}
${g.length ? g.map(([id, name, a]) => `<h2 id="${id}">${esc(name)}</h2>${list(a)}`).join('\n') : list(mine)}`,
  }));
}

// ---------- /go/: where the Instagram profile link lands ----------
// reels/live.json: `numbers` gives every quiz a number that is shown inside its reels, so a number must never change
// or be reused; `reels` lists the published reels, newest first. Korean only, no ads, kept out of search and the sitemap.
function goPage() {
  const live = readJson('reels', 'live.json');
  const all = contents.filter((c) => c.text[DEF]);
  for (const c of all) if (!live.numbers[c.slug]) throw new Error(`[reels/live.json] "${c.slug}" needs a number`);
  const nos = Object.values(live.numbers);
  if (new Set(nos).size !== nos.length) throw new Error('[reels/live.json] a number is used twice');
  for (const v of live.reels) if (!live.numbers[v.slug]) throw new Error(`[reels/live.json] unknown slug "${v.slug}"`);
  live.reels = live.reels.filter((v) => all.some((c) => c.slug === v.slug)); // reels of pages that are not published
  all.sort((x, y) => live.numbers[x.slug] - live.numbers[y.slug]);
  const link = (c) => href(DEF, `${c.slug}/`);
  const cover = (v) => {
    fs.mkdirSync(path.join(OUT, 'go'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'reels/cover', `${v.cover}.jpg`), path.join(OUT, 'go', `${v.cover}.jpg`));
    return `${base}/go/${v.cover}.jpg`;
  };
  const top = live.reels[0];
  const t = all.find((c) => c.slug === top.slug);
  const row = (c) => {
    const mine = live.reels.filter((v) => v.slug === c.slug).slice(0, 3); // the newest three covers of this quiz
    return `<a href="${link(c)}"><i>${live.numbers[c.slug]}</i><div><b>${c.emoji} ${esc(c.text[DEF].title)}</b>${mine.length ? `<div class="shots">${mine.map((v) => `<img src="${cover(v)}" alt="${esc(v.hook)}" width="720" height="960" loading="lazy">`).join('')}</div>` : ''}</div></a>`;
  };
  write('go/index.html', page({
    lang: DEF, langs: [DEF], rel: 'go/', plain: true,
    title: `영상에서 본 계산기 | ${site.langs[DEF].name}`,
    desc: '인스타 영상에서 본 그 계산기, 번호만 누르면 바로 시작',
    image: `${origin}${base}/assets/og-${DEF}.png`,
    body: `<div class="hero"><h1>영상에서 몇 번 봤어? 👀</h1><p>번호 누르면 바로 시작 ㄱㄱ</p></div>
<div class="nums">${all.map((c) => `<a href="${link(c)}" aria-label="${live.numbers[c.slug]}번 ${esc(c.text[DEF].title)}">${live.numbers[c.slug]}</a>`).join('')}</div>
<a class="reel" href="${link(t)}"><img src="${cover(top)}" alt="${esc(top.hook)}" width="720" height="960">
<div><span class="tag">방금 올린 영상 · ${live.numbers[t.slug]}번</span><b>${esc(t.text[DEF].title)}</b><p>1분이면 끝나요 · 가입 없음</p><span class="btn">${esc(top.btn)}</span></div></a>
<h2>번호 기억 안 나면 여기서 찾기</h2><div class="golist">${all.map(row).join('')}</div>`,
  }));
}

// ---------- test intro + quiz ----------
function testPage(t, lang) {
  const x = t.text[lang];
  const u = UI[lang];
  const rel = `${t.slug}/`;
  const types = t.order.map((k) => `<a href="${href(lang, `${rel}r/${k}/`)}"><span>${t.results[k].emoji}</span>${esc(x.results[k].name)}</a>`).join('');
  write(`${pre(lang)}${rel}index.html`, page({
    lang, langs: t.langs, rel,
    title: `${x.title} | ${site.langs[lang].name}`,
    desc: x.desc,
    image: abs(lang, `${rel}img/cover-og.png`),
    color: t.color, bg: t.bg,
    body: `<div class="card" id="intro">
<div class="big">${t.emoji}</div>
<h1>${esc(x.title)}</h1>
<p class="lead">${esc(x.desc)}</p>
${citeLine(t, lang)}
<button class="btn" id="start" type="button" style="margin-top:28px">${u.start}</button>
<p class="meta">${fill(u.meta, { n: x.questions.length })}</p>
<h2>${fill(u.types, { n: t.order.length })}</h2>
<div class="all">${types}</div>
</div>
<div class="card" id="app" hidden></div>
${readCard(t, lang)}`,
    scripts: `<script>window.TEST=${json({ questions: x.questions, answers: t.answers, bands: t.bands, strict: t.strict, order: t.order, back: u.back })}</script>
<script>${inline('app.js')}</script>`,
  }));
}

// ---------- gear ----------
// Optional tests/<slug>/gear.<lang>.json: what to wear or buy, per result. An item may carry a `link`
// (affiliate). As soon as one does, `ad` (the paid-link notice) is required and shown above the items.
function gearBox(t, lang, key) {
  const f = path.join(ROOT, 'tests', t.slug, `gear.${lang}.json`);
  if (!fs.existsSync(f)) return '';
  const g = JSON.parse(fs.readFileSync(f, 'utf8'));
  const set = g.sets[key];
  if (!set) return '';
  const paid = set.items.some((i) => i.link);
  if (paid && !g.ad) throw new Error(`[${t.slug}] gear.${lang}.json has links but no "ad" notice`);
  const item = (i) => {
    const inner = `<span>${i.e}</span><div><b>${esc(i.name)}</b><small>${esc(i.why)}</small></div>`;
    return i.link ? `<a href="${esc(i.link)}" target="_blank" rel="sponsored nofollow noopener">${inner}</a>` : `<div>${inner}</div>`;
  };
  return `<h2>${esc(g.title)}</h2>${paid ? `<p class="ad">${esc(g.ad)}</p>` : ''}
<h3>${esc(set.h)}</h3><div class="gear">${set.items.map(item).join('')}</div>
${g.seasons ? `<h3>${esc(g.seasonsTitle)}</h3><div class="gear">${g.seasons.map((s) => item({ e: s.e, name: s.h, why: s.t })).join('')}</div>` : ''}`;
}

// ---------- result pages ----------
function resultPage(t, lang, key) {
  const x = t.text[lang];
  const u = UI[lang];
  const r = { ...t.results[key], ...x.results[key] };
  const rel = `${t.slug}/r/${key}/`;
  const img = (name) => href(lang, `${t.slug}/img/${name}`);
  const pair = (label, k) => `<a href="${href(lang, `${t.slug}/r/${k}/`)}"><small>${label}</small><div class="e">${t.results[k].emoji}</div><b>${esc(x.results[k].name)}</b></a>`;
  const share = {
    url: abs(lang, rel),
    title: fill(u.shareTitle, { test: x.title, name: r.name }),
    text: fill(u.shareText, { name: r.name, emoji: r.emoji, tagline: r.tagline }),
    copied: u.copied,
  };
  write(`${pre(lang)}${rel}index.html`, page({
    lang, langs: t.langs, rel,
    title: `${r.name} | ${x.title}`,
    desc: `${r.tagline}. ${r.desc}`.slice(0, 150),
    image: abs(lang, `${t.slug}/img/${key}-og.png`),
    color: t.color, bg: t.bg,
    body: `<div class="card">
<div class="center"><span class="tag" data-mine hidden>${u.mine}</span><span class="tag" data-visitor>${esc(x.title)}</span></div>
<div class="big" style="margin-top:18px">${r.emoji}</div>
<div class="rname">${esc(r.name)}</div>
<div class="rtag">${esc(r.tagline)}</div>
<a class="btn" data-visitor href="${href(lang, `${t.slug}/`)}" style="margin-top:22px">${u.try}</a>
<p class="desc">${esc(r.desc)}</p>
<h2>${esc(x.traitsTitle || u.traits)}</h2>
<ul class="traits">${r.traits.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
<h2>${u.tip}</h2>
<div class="tip">${esc(r.tip)}</div>
${r.good ? `<h2>${u.match}</h2>
<div class="pair">${pair(u.good, r.good)}${pair(u.bad, r.bad)}</div>` : ''}
${gearBox(t, lang, key)}
<div class="share">
<button class="btn" id="share" type="button">${u.share}</button>
<button class="btn line" id="copy" type="button">${u.copy}</button>
<div class="saves">
<a class="btn ghost" href="${img(`${key}-story.png`)}" download="${t.slug}-${key}-story.png">${u.story}</a>
<a class="btn ghost" href="${img(`${key}-sq.png`)}" download="${t.slug}-${key}.png">${u.feed}</a>
</div>
<a class="btn ghost" data-mine hidden href="${href(lang, `${t.slug}/`)}">${u.retry}</a>
</div>
${othersList(t.slug, lang)}
${sourceBox(t, lang)}
</div>`,
    scripts: `<script>window.SHARE=${json(share)}</script>
<script>${inline('share.js')}</script>`,
  }));
}

// ---------- games ----------
// tools/<slug>/game/: main.js is bundled, game.html fills the first screen, and the site's usual blocks follow below it.
function gamePage(c, lang) {
  const x = c.text[lang], rel = `${c.slug}/`, src = path.join(ROOT, 'tools', c.slug, 'game'), out = path.join(OUT, pre(lang), c.slug);
  const { buildSync } = createRequire(import.meta.url)('esbuild');
  fs.mkdirSync(path.join(out, 'img'), { recursive: true });
  const js = buildSync({ entryPoints: [path.join(src, 'main.js')], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' }).outputFiles[0].contents;
  const v = createHash('sha1').update(js).update(fs.readFileSync(path.join(src, 'game.css'))).digest('hex').slice(0, 8);
  fs.writeFileSync(path.join(out, 'game.js'), js);
  for (const f of ['game.css', 'font.woff2']) fs.copyFileSync(path.join(src, f), path.join(out, f));
  fs.copyFileSync(path.join(src, 'cover.jpg'), path.join(out, 'img', 'cover.jpg'));
  write(`${pre(lang)}${rel}index.html`, page({
    lang, langs: c.langs, rel, color: c.color, bg: c.bg,
    title: `${x.title} | ${site.langs[lang].name}`, desc: x.desc, image: abs(lang, `${rel}img/cover.jpg?v=${v}`),
    head: `<link rel="preload" href="font.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="game.css?v=${v}">`,
    bodyClass: 'play', before: fs.readFileSync(path.join(src, 'game.html'), 'utf8'),
    body: `<div class="card read">${x.guide.map((g) => `<h2>${esc(g.h)}</h2>${g.p.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}
${othersList(c.slug, lang)}</div>`,
    scripts: `<script>window.SHARE=${json({ url: abs(lang, rel), title: x.title, text: x.desc, copied: UI[lang].copied })}</script>
<script>${inline('share.js')}</script>
<script src="game.js?v=${v}"></script>`,
  }));
}

// ---------- calculators ----------
function toolPage(c, lang) {
  const x = c.text[lang];
  const u = UI[lang];
  const rel = `${c.slug}/`;
  const app = fs.readFileSync(path.join(ROOT, 'tools', c.slug, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
  const next = othersList(c.slug, lang);
  write(`${pre(lang)}${rel}index.html`, page({
    lang, langs: c.langs, rel,
    title: `${x.seoTitle || x.title} | ${site.langs[lang].name}`,
    desc: x.seoDesc || x.desc,
    image: abs(lang, `${rel}img/cover-og.png`),
    color: c.color, bg: c.bg,
    body: `<div class="card">
<div class="big">${c.emoji}</div>
<h1>${esc(x.title)}</h1>
<p class="lead">${esc(x.desc)}</p>
${citeLine(c, lang)}
<div id="tool"></div>
<div id="out" aria-live="polite" hidden></div>
<div class="share" id="sharebox" hidden>
<button class="btn" id="share" type="button">${u.share}</button>
<button class="btn line" id="copy" type="button">${u.copy}</button>
</div>
</div>
${readCard(c, lang)}
${next && `<div class="card read">${next}</div>`}
${c.updated ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@type': 'WebApplication', name: x.title, description: x.seoDesc || x.desc, url: abs(lang, rel), inLanguage: lang, applicationCategory: 'FinanceApplication', operatingSystem: 'Any', isAccessibleForFree: true, datePublished: c.published, dateModified: c.updated, publisher: { '@type': 'Organization', name: site.langs[lang].name, url: abs(lang, '') } })}</script>` : ''}`,
    scripts: `<script>window.TOOL=${json({ lang, t: x.t, data: { holidays: x.holidays || c.holidays, workdays: x.workdays, regions: x.regions } })};window.SHARE=${json({ url: abs(lang, rel), title: x.title, text: x.desc, copied: u.copied })}</script>
<script>${inline('tool.js')}</script>
<script>${app}</script>
<script>${inline('share.js')}</script>`,
  }));
}

// ---------- about, privacy, contact ----------
function docPage(name, lang) {
  const x = readJson('pages', `${name}.json`)[lang];
  const vars = { name: site.langs[lang].name, contact: site.contact || '' };
  const para = (p) => esc(fill(p, vars)).replace(/https:\/\/[^\s)、。]+/g, (l) => `<a href="${l}" target="_blank" rel="noopener">${l}</a>`).replace(/[\w.+-]+@[\w-]+\.[\w.]+\w/g, (m) => `<a href="mailto:${m}">${m}</a>`);
  write(`${pre(lang)}${name}/index.html`, page({
    lang, langs: LANGS, rel: `${name}/`,
    title: `${x.title} | ${site.langs[lang].name}`,
    desc: fill(x.desc, vars),
    image: `${origin}${base}/assets/og-${lang}.png`,
    body: `<div class="card read doc"><h1>${esc(x.title)}</h1>${x.body.map((b) => `${b.h ? `<h2>${esc(b.h)}</h2>` : ''}${b.p.filter((p) => site.contact || !p.includes('{contact}')).map((p) => `<p>${para(p)}</p>`).join('')}`).join('')}</div>`,
  }));
}

// ---------- images ----------
const font = (pkg, file) => pathToFileURL(path.join(ROOT, 'node_modules', pkg, 'dist/web/variable/woff2', file)).href;

// Fonts per language for rendered images. Pretendard covers Latin and Korean.
const cssImport = (pkg) => `@import url("${pathToFileURL(path.join(ROOT, 'node_modules/@fontsource-variable', pkg, 'index.css')).href}");`;
const FONTS = {
  ja: { family: 'PJ,P' },
  zh: { family: '"Noto Sans SC Variable",P', css: cssImport('noto-sans-sc') },
  'zh-tw': { family: '"Noto Sans TC Variable",P', css: cssImport('noto-sans-tc') },
  hi: { family: 'P,"Noto Sans Devanagari Variable"', css: cssImport('noto-sans-devanagari') },
  th: { family: 'P,"Noto Sans Thai Variable"', css: cssImport('noto-sans-thai') },
};
const CJK = ['ko', 'ja', 'zh', 'zh-tw'];

function cardHtml({ lang, w, h, bg, color, kicker, emoji, name, tagline, traits, foot }) {
  const tall = h > w * 1.4;
  const wide = w > h * 1.4;
  const u = wide ? h / 630 : w / 1080; // scale unit
  const px = (n) => `${Math.round(n * u)}px`;
  const long = [...name].length > (CJK.includes(lang) ? 9 : 18); // shrink long names so they fit two lines
  const nameSize = (wide ? 64 : 88) * (long ? 0.82 : 1);
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
${FONTS[lang]?.css || ''}
@font-face{font-family:P;src:url("${font('pretendard', 'PretendardVariable.woff2')}") format("woff2");font-weight:100 900}
@font-face{font-family:PJ;src:url("${font('pretendard-jp', 'PretendardJPVariable.woff2')}") format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{width:${w}px;height:${h}px;background:${bg};font-family:${FONTS[lang]?.family || 'P'},sans-serif;color:#1c1c1e;display:flex;align-items:center;justify-content:center;${lang === 'ja' ? 'line-break:strict;word-break:auto-phrase' : lang.startsWith('zh') ? 'line-break:strict' : lang === 'ko' ? 'word-break:keep-all' : 'overflow-wrap:break-word;hyphens:auto'};overflow:hidden}
.c{width:${wide ? px(1080) : px(920)};${wide ? `height:${px(510)};display:flex;align-items:center;gap:${px(48)};padding:${px(48)} ${px(56)};` : `padding:${px(tall ? 90 : 64)} ${px(64)};text-align:center;`}background:#fff;border-radius:${px(56)};box-shadow:0 ${px(20)} ${px(60)} rgba(0,0,0,.08)}
.k{display:inline-block;font-size:${px(wide ? 24 : 34)};font-weight:700;color:${color};background:${bg};padding:${px(10)} ${px(26)};border-radius:999px}
.e{font-size:${px(wide ? 190 : tall ? 260 : 200)};line-height:1.15;${wide ? 'flex:none' : `margin-top:${px(tall ? 56 : 28)}`}}
.n{font-size:${px(nameSize)};font-weight:900;letter-spacing:${['hi', 'th'].includes(lang) ? 0 : '-.03em'};line-height:${['hi', 'th'].includes(lang) ? 1.4 : 1.2};margin-top:${px(wide ? 18 : 20)};text-wrap:balance}
.t{font-size:${px(wide ? 30 : 40)};font-weight:600;color:#6b6b70;margin-top:${px(14)};line-height:1.4;text-wrap:balance}
.l{list-style:none;margin-top:${px(52)};text-align:left}
.l li{font-size:${px(38)};font-weight:600;background:#f5f5f7;border-radius:${px(24)};padding:${px(26)} ${px(34)};margin-top:${px(18)};line-height:1.35}
.f{position:absolute;left:0;right:0;bottom:${px(wide ? 18 : tall ? 110 : 34)};text-align:center;font-size:${px(wide ? 22 : 32)};font-weight:700;color:${color}}
</style></head><body>
<div class="c">${wide ? `<div class="e">${emoji}</div><div>` : ''}
<span class="k">${esc(kicker)}</span>
${wide ? '' : `<div class="e">${emoji}</div>`}
<div class="n">${esc(name)}</div>
<div class="t">${esc(tagline)}</div>
${traits && tall ? `<ul class="l">${traits.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
${wide ? '</div>' : ''}</div>
<div class="f">${esc(foot)}</div>
</body></html>`;
}

async function images() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const jobs = [];
  const shot = (rel, opts) => { if (!onlyNew || !fs.existsSync(path.join(OUT, rel))) jobs.push([rel, opts]); };
  const sizes = { og: [1200, 630], sq: [1080, 1080], story: [1080, 1920] };
  for (const lang of LANGS) {
    const s = site.langs[lang];
    shot(`assets/og-${lang}.png`, { lang, w: 1200, h: 630, bg: '#fff1ee', color: '#ff5a5f', kicker: host, emoji: '🎁', name: s.name, tagline: s.tagline, foot: '' });
  }
  for (const t of tests) for (const lang of t.langs) {
    const x = t.text[lang];
    const common = { lang, bg: t.bg, color: t.color };
    const dir = `${pre(lang)}${t.slug}/img`;
    shot(`${dir}/cover-og.png`, { ...common, w: 1200, h: 630, kicker: `※ ${x.cite}`, emoji: t.emoji, name: x.title, tagline: x.desc, foot: host });
    for (const key of t.order) {
      const r = x.results[key];
      for (const [kind, [w, h]] of Object.entries(sizes)) {
        shot(`${dir}/${key}-${kind}.png`, { ...common, w, h, kicker: x.title, emoji: t.results[key].emoji, name: r.name, tagline: r.tagline, traits: r.traits, foot: `${host}/${t.slug}` });
      }
    }
  }
  for (const c of tools.filter((t) => !t.game)) for (const lang of c.langs) {
    const x = c.text[lang];
    shot(`${pre(lang)}${c.slug}/img/cover-og.png`, { lang, bg: c.bg, color: c.color, w: 1200, h: 630, kicker: `※ ${x.cite}`, emoji: c.emoji, name: x.title, tagline: x.desc, foot: host });
  }
  const worker = async (n) => {
    const pg = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
    const tmp = path.join(os.tmpdir(), `testlab-card-${process.pid}-${n}.html`);
    for (let job; (job = jobs.shift());) {
      const [rel, opts] = job;
      await pg.setViewportSize({ width: opts.w, height: opts.h });
      fs.writeFileSync(tmp, cardHtml(opts));
      await pg.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
      await pg.evaluate(() => document.fonts.ready);
      const p = path.join(OUT, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      await pg.screenshot({ path: p });
    }
    fs.rmSync(tmp, { force: true });
  };
  await Promise.all(Array.from({ length: Math.min(6, os.availableParallelism()) }, (_, n) => worker(n)));
  await browser.close();
}

// ---------- run ----------
// A full build starts from an empty docs/; --no-img keeps the existing images; --new-img only renders missing ones.
if (withImages && !onlyNew) fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
if (site.adsense) write('ads.txt', `google.com, ${site.adsense}, DIRECT, f08c47fec0942fa0\n`);
for (const f of ['style.css', 'lang.js']) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(OUT, 'assets', f));
write('.nojekyll', '');
// GitHub Pages reads the custom domain from this file.
if (!host.includes('/') && !host.endsWith('github.io')) write('CNAME', `${host}\n`);
const urls = [], edited = {};
for (const lang of LANGS) {
  hub(lang);
  urls.push(abs(lang, ''));
  for (const t of tests.filter((x) => x.text[lang])) {
    testPage(t, lang);
    urls.push(abs(lang, `${t.slug}/`));
    for (const key of t.order) { resultPage(t, lang, key); urls.push(abs(lang, `${t.slug}/r/${key}/`)); }
  }
  for (const c of tools.filter((x) => x.text[lang])) { (c.game ? gamePage : toolPage)(c, lang); urls.push(abs(lang, `${c.slug}/`)); if (c.updated) edited[abs(lang, `${c.slug}/`)] = c.updated; }
  for (const p of PAGES) { docPage(p, lang); urls.push(abs(lang, `${p}/`)); }
}
for (const a of articles) { const u = articlePage(a); urls.push(u); edited[u] = a.updated; }
goPage();
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.filter((u) => u.startsWith(abs(DEF, '')) && shown(DEF, u.slice(abs(DEF, '').length))).map((u) => `<url><loc>${u}</loc>${edited[u] ? `<lastmod>${edited[u]}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
// a hidden trial page: not linked, not in the sitemap, noindex
if (site.publish.includes('trip-map')) fs.mkdirSync(path.join(OUT, 'trip-map'), { recursive: true });
if (site.publish.includes('trip-map')) for (const f of ['index.html', 'mapdata.js', 'mp4-muxer.js', 'mp4-muxer.LICENSE.txt', 'engine.js', 'photos.js']) fs.copyFileSync(path.join(ROOT, 'proto/trip-map', f), path.join(OUT, 'trip-map', f));
write('404.html', page({ lang: DEF, langs: [DEF], rel: '404.html', plain: true, title: `없는 페이지 | ${site.langs[DEF].name}`, desc: '주소가 바뀌었거나 없는 페이지입니다.', image: `${origin}${base}/assets/og-${DEF}.png`,
  body: `<div class="card read doc"><h1>없는 페이지예요</h1><p>주소가 바뀌었거나 잘못 적힌 것 같아요.</p><div class="all"><a href="${href(DEF, '')}"><span>🏠</span>처음으로 가기</a></div></div>` }));
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
if (withImages) await images();
console.log(`built ${tests.length} quiz(zes) and ${tools.length} calculator(s) in ${LANGS.length} language(s), ${urls.length} pages${withImages ? ', images rendered' : ''}`);
