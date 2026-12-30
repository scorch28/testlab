tool(function (h) {
  var t = h.t, YEAR = 2027, root = document.getElementById('tool'), out = document.getElementById('out');
  function won(n) { return n.toLocaleString('ko-KR'); }
  function cut(n) { return Math.floor(n / 10 + 1e-9) * 10; } // amounts under 10 won are dropped

  var kind = h.choice(t.fuel, [['gas', t.gas], ['ev', t.ev]]);
  var cc = h.field(t.cc, h.el('input', { type: 'number', inputMode: 'numeric', value: 1999, min: 50, max: 10000 }));
  root.appendChild(h.el('div', { className: 'hint' }, t.ccHint));
  var chips = h.el('div', { className: 'choice' });
  t.presets.forEach(function (p) {
    var b = h.el('button', { type: 'button' }, p[0]);
    b.onclick = function () { cc.value = p[1]; };
    chips.appendChild(b);
  });
  root.appendChild(chips);
  var year = h.field(t.year, h.el('select'));
  for (var y = YEAR; y >= YEAR - 12; y--) year.appendChild(h.el('option', { value: y }, h.fill(y === YEAR - 12 ? t.older : t.y, { y: y })));
  year.value = 2022;
  var half = h.choice(t.half, [[1, t.h1], [2, t.h2]]);

  // Local Tax Act art. 127: tax for each half year, before the 30% education tax.
  function halves(ev, size, y0, h0) {
    if (ev) return { tax: [50000, 50000], off: 0 };
    var full = size * (size <= 1000 ? 80 : size <= 1600 ? 140 : 200);
    var age2 = YEAR - y0 + 1, age1 = h0 === 1 ? age2 : age2 - 1;
    var off = function (n) { return Math.max(0, Math.min(12, n) - 2) * 0.05; };
    return { tax: [full / 2 * (1 - off(age1)), full / 2 * (1 - off(age2))], off: off(age2) };
  }
  h.button(t.go, function () {
    var ev = kind() === 'ev', size = Math.round(+cc.value);
    if (!ev && !(size >= 50 && size <= 10000)) return h.say(t.bad);
    var r0 = halves(ev, size, +year.value, half()), a = r0.tax[0], b = r0.tax[1], base = a + b;
    var pay = function (off) { var car = cut(base - off); return car + cut(car * 0.3); };
    var all = pay(0), rows = [[t.jan, pay(base * 334 / 365 * 0.05)], [t.mar, pay(base * 275 / 365 * 0.05)], [t.jun, pay(b * 0.05)], [t.sep, pay(b * 92 / 184 * 0.05)]];
    h.result(function (r) {
      r.add('rtag', t.head);
      r.add('rname huge', h.fill(t.won, { n: won(all) }));
      r.add('rname', h.fill(t.save, { n: won(all - rows[0][1]) }));
      r.add('rtag', t.edu);
      rows.forEach(function (x, i) { r.row(x[0], h.fill(t.less, { n: won(x[1]), s: won(all - x[1]) }), !i); });
      r.row(t.none, h.fill(t.won, { n: won(all) }));
      if (!ev) r.row(t.age, r0.off ? h.fill(t.ageV, { p: Math.round(r0.off * 100) }) : t.ageNo);
      h.share(h.fill(t.share, { n: won(all - rows[0][1]) }));
    });
  });
});
