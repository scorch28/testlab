/* Travel recap engine: stops in, a deterministic frame painter out. Everything stays in the page. */
window.Trip = (function () {
  'use strict';
  var M = window.MAPDATA, W = 720, H = 1280, R = 6371;
  var FONT = 'Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif';
  var rad = Math.PI / 180;
  function mx(lon) { return lon * rad; }
  function my(lat) { lat = Math.max(-80, Math.min(84, lat)); return -Math.log(Math.tan(Math.PI / 4 + lat * rad / 2)); }
  function km(a, b) { var p = Math.sin((b.lat - a.lat) * rad / 2), q = Math.sin((b.lon - a.lon) * rad / 2); return 2 * R * Math.asin(Math.sqrt(p * p + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * q * q)); }
  function build(list, open) { return list.map(function (f) { var o = [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var i = 0; i < f.length; i += 2) { var x = mx(f[i]), y = my(f[i + 1]); o.push(x, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { p: o, b: [x0, y0, x1, y1] }; }); }
  var world = build(M.world), near = build(M.near), bord = build(M.bord);

  var THEMES = {
    night: { name: '밤', sea: ['#0b1b33', '#071225'], land: '#1d3557', edge: '#4f7cac', text: '#fff', sub: '#a9c1de', hot: '#ffd34d', line: ['#ff8fa3', '#ffd34d', '#5eead4', '#93c5fd', '#d8b4fe'] },
    spring: { name: '봄', sea: ['#ffe3ec', '#ffcfdd'], land: '#fffaf5', edge: '#f3a6bd', text: '#5b2338', sub: '#9c5670', hot: '#e0366f', line: ['#e0366f', '#f28b30', '#2f9e6e', '#7c5cdb', '#1d8fc9'] },
    summer: { name: '여름', sea: ['#38bdf8', '#0284c7'], land: '#fff6d8', edge: '#0f6fa8', text: '#fff', sub: '#e0f4ff', hot: '#fff04d', line: ['#ff4d6d', '#ff8a00', '#0f766e', '#7c3aed', '#be185d'] },
    autumn: { name: '가을', sea: ['#4a2618', '#2f170f'], land: '#d9893b', edge: '#7a3d17', text: '#fff3df', sub: '#efc79a', hot: '#ffd166', line: ['#fff3df', '#7f1d1d', '#fde047', '#14532d', '#1e3a8a'] },
    winter: { name: '겨울', sea: ['#cfe3f3', '#a9c9e2'], land: '#ffffff', edge: '#7fa6c6', text: '#17324d', sub: '#46698a', hot: '#c81e3a', line: ['#c81e3a', '#166534', '#1d4ed8', '#b45309', '#7e22ce'] }
  };
  function season(m) { return m < 3 || m === 12 ? 'winter' : m < 6 ? 'spring' : m < 9 ? 'summer' : 'autumn'; }

  function place(lat, lon) {
    var best = null, d = 1e9;
    M.kr.forEach(function (k) { var v = km({ lat: lat, lon: lon }, { lat: k[1], lon: k[2] }); if (v < d) { d = v; best = { n: k[0], kr: 1 }; } });
    if (d > 45) { d = 1e9; M.places.forEach(function (k) { if (Math.abs(k[1] - lat) > 6) return; var v = km({ lat: lat, lon: lon }, { lat: k[1], lon: k[2] }); if (v < d) { d = v; best = { n: k[0], kr: 0 }; } }); }
    if (d > 400) return null;
    return find(best.n) && best.kr ? find(best.n) : { n: best.n, lat: lat, lon: lon, kr: 0 };
  }
  function find(n) {
    n = String(n).trim(); var c = M.center[n]; if (c) return { n: n, lat: c[0], lon: c[1], kr: 1 };
    var l = M.kr.filter(function (k) { return k[0] === n; });
    if (l.length) return { n: n, lat: l.reduce(function (a, k) { return a + k[1]; }, 0) / l.length, lon: l.reduce(function (a, k) { return a + k[2]; }, 0) / l.length, kr: 1 };
    var p = M.places.filter(function (k) { return k[0] === n; })[0]; return p ? { n: n, lat: p[1], lon: p[2], kr: 0 } : null;
  }
  var names = []; (function () { var s = {}; M.kr.forEach(function (k) { if (!s[k[0]]) { s[k[0]] = 1; names.push(k[0]); } }); M.places.forEach(function (k) { if (!s[k[0]]) { s[k[0]] = 1; names.push(k[0]); } }); })();

  /* photos: [{t:Date, lat, lon}] -> visits, one per place and stay */
  function fromPhotos(ph) {
    var o = [], cache = {};
    ph.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (p) {
      var k = p.lat.toFixed(2) + ',' + p.lon.toFixed(2), c = k in cache ? cache[k] : (cache[k] = place(p.lat, p.lon)); if (!c) return;
      var l = o[o.length - 1]; if (l && l.n === c.n && p.t - l.end < 4 * 864e5) { l.end = p.t; l.c++; return; }
      o.push({ n: c.n, lat: c.lat, lon: c.lon, kr: c.kr, t: p.t, end: p.t, c: 1 });
    });
    return o;
  }
  function guessHome(v) { var d = {}; v.forEach(function (x) { d[x.n] = (d[x.n] || 0) + 1 + (x.end ? (x.end - x.t) / 864e5 : 0); }); var b = null; Object.keys(d).forEach(function (n) { if (!b || d[n] > d[b]) b = n; }); return b; }

  /* visits -> legs. Between two trips more than two days apart you went home. */
  function legs(v, home) {
    var h = find(home), o = [], at = h;
    function go(to, t) { if (at && at.n !== to.n) o.push({ a: at, b: to, t: t }); at = to; }
    v.forEach(function (x, i) { var p = v[i - 1]; if (p && h && x.t - (p.end || p.t) > 2 * 864e5) go(h, p.end || p.t); go(x, x.t); });
    if (h) go(h, v.length ? v[v.length - 1].end || v[v.length - 1].t : new Date());
    return o;
  }

  var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function wrap(d) { return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; }

  function create(visits, opt) {
    var L = legs(visits, opt.home), th = THEMES[opt.theme] || THEMES.night, i;
    var total = 0; L.forEach(function (l) {
      l.km = km(l.a, l.b); l.from = total; total += l.km; l.far = !(l.a.kr && l.b.kr);
      l.air = l.far ? l.km > 250 : /제주|서귀포|울릉/.test(l.a.n + l.b.n);
      l.ax = mx(l.a.lon); l.ay = my(l.a.lat); l.bx = l.ax + wrap(mx(l.b.lon) - l.ax); l.by = my(l.b.lat);
      var dx = l.bx - l.ax, dy = l.by - l.ay, s = (l.a.n < l.b.n ? 1 : -1) * .16; l.cx = (l.ax + l.bx) / 2 - dy * s; l.cy = (l.ay + l.by) / 2 + dx * s;
      l.w = l.km > 1500 ? 3 : l.far ? 1.7 : 1;
    });
    var wsum = L.reduce(function (a, l) { return a + l.w; }, 0) || 1, INTRO = 1, body = Math.max(4, Math.min(opt.max || 16, wsum * .62)), OUT = 3.2, t0 = INTRO;
    L.forEach(function (l) { l.t0 = t0; l.d = body * l.w / wsum; t0 += l.d; });
    var KR = { x: mx(127.75), y: my(36.05), s: 5650 };
    function fit(l) {
      if (!l.far) return KR;
      var w = Math.abs(l.bx - l.ax), h = Math.abs(l.by - l.ay); return { x: (l.ax + l.bx) / 2, y: (l.ay + l.by) / 2, s: Math.max(105, Math.min(4200, Math.min(W * .66 / (w || 1e-6), H * .42 / (h || 1e-6)))) };
    }
    var cams = L.map(fit);
    function cam(t) {
      if (!L.length) return KR; if (t <= L[0].t0) return cams[0];
      for (i = L.length - 1; i > 0 && t < L[i].t0; i--);
      var c = cams[i], p = cams[i - 1] || c, k = ease((t - L[i].t0) / Math.min(.9, L[i].d * .55));
      if (t > t0) { var e = ease((t - t0) / .8), all = L.some(function (l) { return !l.far; }) ? KR : c; return mix(c, all, e); }
      return mix(p, c, k);
    }
    function mix(a, b, k) { return { x: a.x + wrap(b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * k) }; }
    var cities = {}, days = {}; visits.forEach(function (v) { if (v.n !== opt.home) { cities[v.n] = (cities[v.n] || 0) + 1; } });
    var top = Object.keys(cities).sort(function (a, b) { return cities[b] - cities[a]; })[0], nc = Object.keys(cities).length, hp = find(opt.home), far = null; visits.forEach(function (v) { if (hp && (!far || km(hp, v) > km(hp, far))) far = v; });

    function draw(g, t) {
      var c = cam(t), X = function (x) { return (x - c.x) * c.s + W / 2; }, Y = function (y) { return (y - c.y) * c.s + H * .54; };
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, th.sea[0]); gr.addColorStop(1, th.sea[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      var close = c.s > 1800, vx0 = c.x - W / 2 / c.s, vx1 = c.x + W / 2 / c.s, vy0 = c.y - H * .54 / c.s, vy1 = c.y + H * .46 / c.s;
      g.lineJoin = g.lineCap = 'round';
      function shapes(set, stroke) {
        g.beginPath(); for (var off = -1; off <= 1; off++) { var o = off * 2 * Math.PI; set.forEach(function (f) { var b = f.b; if (b[2] + o < vx0 || b[0] + o > vx1 || b[3] < vy0 || b[1] > vy1) return; var p = f.p; g.moveTo(X(p[0] + o), Y(p[1])); for (var k = 2; k < p.length; k += 2) g.lineTo(X(p[k] + o), Y(p[k + 1])); if (!stroke) g.closePath(); }); }
      }
      var fine = close && vx0 > mx(119.6) && vx1 < mx(136.4);
      shapes(fine ? near : world); g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.fillStyle = th.land; g.fill(); g.restore(); g.strokeStyle = th.edge; g.lineWidth = 1.6; g.stroke();
      shapes(bord, true); g.globalAlpha = .45; g.setLineDash([5, 6]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;

      var cur = -1, prog = 0, dist = 0; L.forEach(function (l, k) { if (t >= l.t0) { cur = k; prog = ease((t - l.t0) / (l.d * .86)); } }); if (cur >= 0) dist = L[cur].from + L[cur].km * prog;
      var shown = {}, order = [];
      function show(p, k) { if (!shown[p.n]) { shown[p.n] = { p: p, k: k }; order.push(p.n); } else shown[p.n].k = Math.max(shown[p.n].k, k); }
      if (opt.home && find(opt.home)) show(find(opt.home), 1);
      for (var k = 0; k <= cur; k++) {
        var l = L[k], q = k === cur ? prog : 1, ox = Math.round((c.x - (l.ax + l.bx) / 2) / (2 * Math.PI)) * 2 * Math.PI;
        g.strokeStyle = th.line[k % th.line.length]; g.lineWidth = k === cur ? 6 : 3; g.globalAlpha = k === cur ? 1 : .62; g.beginPath(); g.moveTo(X(l.ax + ox), Y(l.ay));
        for (var s = 1; s <= 26; s++) { var u = q * s / 26, v = 1 - u; g.lineTo(X(v * v * l.ax + 2 * v * u * l.cx + u * u * l.bx + ox), Y(v * v * l.ay + 2 * v * u * l.cy + u * u * l.by)); } g.stroke(); g.globalAlpha = 1;
        show(l.a, 1); show(l.b, k === cur ? (q > .82 ? 2 : 0) : 1);
      }
      var used = [[0, 0, W, 330]];
      order.slice().sort(function (a, b) { var A = L[cur] || {}, r = function (n) { return n === (A.b || {}).n || n === (A.a || {}).n ? 0 : n === opt.home ? 1 : 2; }; return r(a) - r(b); }).forEach(function (n) {
        var o = shown[n]; if (!o.k || (o.p.kr && n !== opt.home && c.s < 1500)) return; var p = o.p, x = X(c.x + wrap(mx(p.lon) - c.x)), y = Y(my(p.lat)); if (x < -20 || x > W + 20 || y < 300 || y > H + 20) return;
        var hm = n === opt.home; g.beginPath(); g.arc(x, y, hm ? 10 : 6.5, 0, 7); g.fillStyle = hm ? th.hot : '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = hm ? '#fff' : th.line[0]; g.stroke();
        var fs = o.k > 1 ? 38 : hm ? 32 : 26; g.font = '800 ' + fs + 'px ' + FONT; var w = g.measureText(n).width, spots = [[14, fs * .35], [-w - 14, fs * .35], [-w / 2, -16], [-w / 2, fs + 12]];
        for (var z = 0; z < 4; z++) { var bx = [x + spots[z][0] - 3, y + spots[z][1] - fs, x + spots[z][0] + w + 3, y + spots[z][1] + 6]; if (bx[0] < 6 || bx[2] > W - 6 || used.some(function (r) { return bx[0] < r[2] && bx[2] > r[0] && bx[1] < r[3] && bx[3] > r[1]; })) continue; used.push(bx); g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.72)'; g.strokeText(n, x + spots[z][0], y + spots[z][1]); g.fillStyle = '#fff'; g.fillText(n, x + spots[z][0], y + spots[z][1]); break; }
      });
      if (cur >= 0 && t < t0) {
        var l2 = L[cur], u2 = prog, v2 = 1 - u2, px = X(c.x + wrap(v2 * v2 * l2.ax + 2 * v2 * u2 * l2.cx + u2 * u2 * l2.bx - c.x)), py = Y(v2 * v2 * l2.ay + 2 * v2 * u2 * l2.cy + u2 * u2 * l2.by);
        var an = Math.atan2(2 * v2 * (l2.cy - l2.ay) + 2 * u2 * (l2.by - l2.cy), 2 * v2 * (l2.cx - l2.ax) + 2 * u2 * (l2.bx - l2.cx));
        g.save(); g.translate(px, py); g.beginPath(); g.arc(0, 0, 32, 0, 7); g.fillStyle = th.hot; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.fill(); g.shadowBlur = 0; g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#1b2430';
        if (l2.air) { g.rotate(an); plane(g); } else { if (Math.cos(an) < 0) g.scale(-1, 1); car(g); } g.restore();
      }
      var hg = g.createLinearGradient(0, 0, 0, 380); hg.addColorStop(0, th.sea[0]); hg.addColorStop(.72, th.sea[0] + 'dd'); hg.addColorStop(1, th.sea[0] + '00'); g.fillStyle = hg; g.fillRect(0, 0, W, 380);
      g.textAlign = 'center'; g.fillStyle = th.text; var ts = 58; do { g.font = '900 ' + ts + 'px ' + FONT; ts -= 2; } while (g.measureText(opt.title).width > W - 70 && ts > 26); g.fillText(opt.title, W / 2, 118);
      g.textAlign = 'left'; g.font = '600 24px ' + FONT; g.fillStyle = th.sub; g.fillText('이동한 거리 (직선)', 42, 180);
      g.font = '900 62px ' + FONT; g.fillStyle = th.hot; g.fillText(Math.round(dist).toLocaleString('en-US') + ' km', 40, 240);
      if (cur >= 0) { g.font = '800 34px ' + FONT; g.fillStyle = th.text; g.fillText((L[cur].t.getMonth() + 1) + '월  ' + L[cur].a.n + ' → ' + L[cur].b.n, 42, 290); }
      g.textAlign = 'right'; g.font = '800 26px ' + FONT; g.fillStyle = th.text; g.globalAlpha = .85; g.fillText('jjanbox.com', W - 32, H - 40); g.globalAlpha = 1; g.textAlign = 'left';
      if (t > t0 + .5) card(g, ease((t - t0 - .5) / .5));
    }
    function card(g, k) {
      g.save(); g.globalAlpha = k; g.fillStyle = th.sea[1] + 'b8'; g.fillRect(0, 0, W, H); g.translate(0, (1 - k) * 60);
      g.fillStyle = '#fff'; g.beginPath(); var x = 60, y = 330, w = W - 120, h = 620, r = 40; g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill();
      g.textAlign = 'center'; g.fillStyle = '#1b2430'; var ts = 44; do { g.font = '900 ' + ts + 'px ' + FONT; ts -= 2; } while (g.measureText(opt.title).width > w - 60 && ts > 22); g.fillText(opt.title, W / 2, 420);
      g.font = '900 88px ' + FONT; g.fillStyle = '#e0366f'; g.fillText(opt.big ? opt.big[0] : Math.round(total).toLocaleString('en-US') + ' km', W / 2, 540);
      var e = total / 40075; g.font = '700 32px ' + FONT; g.fillStyle = '#5b6675'; g.fillText(opt.big ? opt.big[1] : e >= .1 ? '지구 ' + e.toFixed(1) + '바퀴만큼 돌아다님' : '서울↔부산 ' + (total / 650).toFixed(1) + '번 왕복한 거리', W / 2, 598);
      [['다녀온 곳', nc + '곳'], opt.away != null ? ['집 밖에 있던 날', opt.away + '일'] : [(opt.word || '여행') + ' 횟수', trips() + '번'], top && cities[top] > 1 ? ['제일 많이 간 곳', top + ' ' + cities[top] + '번'] : ['제일 멀리 간 곳', far ? far.n : '-']].forEach(function (q, i) { var yy = 690 + i * 78; g.textAlign = 'left'; g.font = '600 32px ' + FONT; g.fillStyle = '#5b6675'; g.fillText(q[0], 110, yy); g.textAlign = 'right'; g.font = '900 38px ' + FONT; g.fillStyle = '#1b2430'; g.fillText(q[1], W - 110, yy); });
      g.textAlign = 'center'; g.font = '900 40px ' + FONT; g.fillStyle = th.text; g.fillText('나도 만들기 👉 jjanbox.com', W / 2, 1040); g.restore(); g.textAlign = 'left';
    }
    function trips() { var n = 0; L.forEach(function (l) { if (l.a.n === opt.home) n++; }); return n || (L.length ? 1 : 0); }
    return { draw: draw, duration: t0 + OUT, km: total, legs: L, cities: nc, trips: trips(), top: top };
  }
  function plane(g) { g.beginPath(); [[20, 0], [15, -3], [5, -3], [-5, -19], [-10, -19], [-5, -3], [-13, -3], [-17, -8], [-20, -8], [-17, 0], [-20, 8], [-17, 8], [-13, 3], [-5, 3], [-10, 19], [-5, 19], [5, 3], [15, 3]].forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.fill(); }
  function car(g) { g.beginPath(); [[-20, 7], [-20, -2], [-13, -4], [-8, -13], [7, -13], [13, -4], [20, -1], [20, 7]].forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.fill(); g.beginPath(); g.arc(-10, 8, 5.5, 0, 7); g.arc(10, 8, 5.5, 0, 7); g.fill(); g.fillStyle = '#ffffffcc'; g.fillRect(-5, -10, 10, 6); }

  return { W: W, H: H, THEMES: THEMES, season: season, place: place, find: find, names: names, fromPhotos: fromPhotos, guessHome: guessHome, create: create };
})();
