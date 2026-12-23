tool(function (h) {
  var t = h.t, DAY = 864e5, HOL = h.data.holidays, WORK = h.data.workdays || [], REG = h.data.regions;
  // Each language file carries its own country's holidays. WORK: weekends worked to make up for a long holiday (China).
  function pickRegion(code) {
    HOL = {};
    for (var d in h.data.holidays) HOL[d] = h.data.holidays[d];
    for (var r in REG.days) if (REG.days[r][1].split(' ').indexOf(code) >= 0) HOL[r] = REG.days[r][0];
  }
  var FIRST = Date.UTC(2027, 0, 1), LAST = Date.UTC(2027, 11, 31);
  // Weekends just outside 2027 still extend a break, so look a few days past both ends.
  function off(d) { var w = new Date(d).getUTCDay(); if (WORK.indexOf(h.iso(d)) >= 0) return false; return w === 0 || w === 6 || !!HOL[h.iso(d)]; }
  function find(k, from, to) {
    var all = [];
    for (var d = from; d <= to; d += DAY) {
      if (off(d)) continue;
      var leave = [], e = d;
      while (leave.length < k) { if (!off(e)) leave.push(e); e += DAY; }
      if (leave[k - 1] > to) break;
      var s = d;
      while (off(s - DAY)) s -= DAY;
      while (off(e)) e += DAY;
      e -= DAY;
      if (s < Date.UTC(2026, 11, 31)) s = FIRST;
      all.push({ s: s, e: e, leave: leave, n: Math.round((e - s) / DAY) + 1 });
    }
    all.sort(function (a, b) { return b.n - a.n || a.s - b.s; });
    var pick = [];
    all.forEach(function (x) {
      if (pick.length < 5 && !pick.some(function (p) { return x.s <= p.e && p.s <= x.e; })) pick.push(x);
    });
    return pick;
  }
  var k = h.slider(t.k, 1, 10, 1, 2, t.days);
  var region = null;
  if (REG) {
    region = h.field(REG.label, h.el('select'));
    region.appendChild(h.el('option', { value: '' }, REG.none));
    REG.list.forEach(function (r) { region.appendChild(h.el('option', { value: r[0] }, r[1])); });
  }
  var when = h.choice(t.when, [['all', t.all], ['h1', t.h1], ['h2', t.h2]]);
  h.button(t.go, function () {
    var n = +k.value;
    if (region) pickRegion(region.value);
    var from = Math.max(h.today(), when() === 'h2' ? Date.UTC(2027, 6, 1) : FIRST);
    var to = when() === 'h1' ? Date.UTC(2027, 5, 30) : LAST;
    var list = find(n, from, to);
    h.result(function (r) {
      if (!list.length) return r.add('rtag', t.none);
      var span = function (x) { return h.date(x.s) + ' ~ ' + h.date(x.e); };
      r.add('rname', h.fill(t.top, { k: n, n: list[0].n }));
      r.add('rtag', span(list[0]));
      list.forEach(function (x, i) {
        var names = [];
        for (var d = x.s; d <= x.e; d += DAY) { var nm = HOL[h.iso(d)]; if (nm && names.indexOf(nm) < 0) names.push(nm); }
        r.pick(h.fill(t.rest, { n: x.n }), span(x), t.use + ': ' + x.leave.map(h.date).join(', '), names.join(', ') || t.plain, i === 0);
      });
      h.share(h.fill(t.share, { k: n, n: list[0].n, r: span(list[0]) }));
    });
  });
});
