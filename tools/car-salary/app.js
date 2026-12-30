tool(function (h) {
  var t = h.t, root = document.getElementById('tool'), out = document.getElementById('out'), box = document.getElementById('sharebox');
  // [name, cheapest passenger trim in 10,000 won, engine cc (0 = electric), km per litre or per kWh]. Checked in December 2026.
  var CARS = [
    ['모닝', 1421, 998, 14.7], ['캐스퍼', 1546, 998, 14.3], ['레이', 1555, 998, 12.9], ['아반떼', 2398, 1999, 14.3], ['셀토스', 2575, 1598, 12.5],
    ['스포티지', 2944, 1598, 12.3], ['투싼', 3140, 1598, 12.2], ['쏘렌토', 3641, 2497, 10.8], ['카니발', 3686, 3470, 9], ['그랜저', 4245, 2497, 11.6],
    ['테슬라 모델 Y', 4999, 0, 5.6], ['제네시스 GV80', 6985, 2497, 9.3], ['BMW 520i', 7200, 1998, 12.1], ['벤츠 E200', 7750, 1999, 12.3]
  ];
  var RATE = 0.059 / 12, GAS = 1807, POWER = 348.4, INSURANCE = 68;
  var n = function (v) { return Math.round(v).toLocaleString('ko-KR'); };
  var big = function (v) { var e = Math.floor(v / 1e4), m = v % 1e4; return (e ? e + '억' + (m ? ' ' : '원') : '') + (m ? n(m) + '만원' : ''); };
  var names = function (a) { return a.map(function (x) { return x[0]; }); };
  var steps = [
    ['pay', t.qPay, names(t.pays), t.payHint], ['car', t.qCar, CARS.map(function (c) { return [c[0], h.fill(t.price, { n: n(c[1]) })]; }), t.carHint],
    ['down', t.qDown, names(t.downs)], ['term', t.qTerm, names(t.terms)], ['km', t.qKm, names(t.kms), t.kmHint]
  ];
  var me = {};
  // Paying in full leaves no loan, so the loan length is skipped.
  function step(i, d) { i += d; return steps[i] && steps[i][0] === 'term' && t.downs[me.down][1] === 1 ? i + d : i; }

  // Monthly cost in 10,000 won.
  function cost(c) {
    var owed = c[1] * (1 - t.downs[me.down][1]), m = owed ? t.terms[me.term][1] : 0, km = t.kms[me.km][1] * 365 / 12;
    var car = c[2] ? c[2] * (c[2] <= 1000 ? 80 : c[2] <= 1600 ? 140 : 200) : 100000;
    var r = { loan: owed ? owed * RATE / (1 - Math.pow(1 + RATE, -m)) : 0, fuel: km / c[3] * (c[2] ? GAS : POWER) / 1e4, ins: INSURANCE / 12, tax: car * 1.3 / 12 / 1e4 };
    r.all = r.loan + r.fuel + r.ins + r.tax;
    return r;
  }

  function show(i, moved) {
    var s = steps[i];
    root.innerHTML = ''; root.hidden = false; out.hidden = true; box.hidden = true;
    var bar = h.el('div', { className: 'bar' }), fill = h.el('i');
    fill.style.width = i / steps.length * 100 + '%';
    bar.appendChild(fill); root.appendChild(bar);
    root.appendChild(h.el('div', { className: 'q slim' }, s[1]));
    if (s[3]) root.appendChild(h.el('div', { className: 'hint' }, s[3]));
    var g = h.el('div', { className: 'cards' });
    s[2].forEach(function (name, j) {
      var b = h.el('button', { type: 'button', className: 'opt' }, name.pop ? name[0] : name);
      if (name.pop) { b.appendChild(h.el('br')); b.appendChild(h.el('small', null, name[1])); }
      b.onclick = function () { me[s[0]] = j; var k = step(i, 1); steps[k] ? show(k, true) : finish(); };
      g.appendChild(b);
    });
    root.appendChild(g);
    if (i) { var k = h.el('button', { type: 'button', className: 'back' }, t.back); k.onclick = function () { show(step(i, -1), true); }; root.appendChild(k); }
    else root.appendChild(h.el('p', { className: 'meta' }, t.privacy));
    if (moved) root.scrollIntoView({ block: 'start' });
  }

  function finish() {
    var c = CARS[me.car], pay = t.pays[me.pay], wage = pay[1] / 12, m = cost(c), p = Math.round(m.all / wage * 100);
    var type = t.types.filter(function (x) { return p <= x[0]; })[0];
    var fit = CARS.filter(function (x) { return cost(x).all / wage <= 0.2; }).pop();
    root.hidden = true;
    h.result(function (r) {
      r.add('rtag', h.fill(t.head, { pay: pay[0], car: c[0] }));
      r.add('rname huge', h.fill(t.pct, { p: p }));
      r.bar(p / 100);
      r.add('rname', type[1]);
      r.add('rtag', type[2]);
      r.row(t.month, h.fill(t.price, { n: n(m.all) }), true);
      if (m.loan) r.row(t.loan, h.fill(t.price, { n: n(m.loan) }));
      r.row(c[2] ? t.fuel : t.charge, h.fill(t.price, { n: n(m.fuel) }));
      r.row(t.ins, h.fill(t.price, { n: n(m.ins) }));
      r.row(t.tax, h.fill(t.price, { n: n(m.tax) }));
      if (t.downs[me.down][1]) r.row(t.down, h.fill(t.price, { n: n(c[1] * t.downs[me.down][1]) }));
      r.row(t.need, big(Math.ceil(m.all * 120 / 100) * 100));
      r.row(t.fit, fit ? fit[0] : t.fitNone, true);
      r.add('rtag', t.fitNote);
      h.share(h.fill(t.share, { pay: pay[0], car: c[0], p: p, type: type[1].replace(/^\S+ /, '') }));
    });
    var b = h.el('button', { type: 'button', className: 'back' }, t.again);
    b.onclick = function () { show(1, true); };
    out.appendChild(b);
  }
  show(0);
});
