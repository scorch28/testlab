tool(function (h) {
  var t = h.t, root = document.getElementById('tool');
  // Lowest rates on the industry association's comparison page for one car, 10% down, 60 months (checked 2026-12-31).
  var LOW = 4.5, HIGH = 7.2;
  var n = function (v) { return Math.round(v).toLocaleString('ko-KR'); };
  function num(label, value, step) { return h.field(label, h.el('input', { type: 'number', inputMode: 'decimal', value: value, min: 0, step: step })); }

  var mode = h.choice(t.mode, [['pay', t.mPay], ['rate', t.mRate]]);
  var price = num(t.price, 4000, 10), down = num(t.down, 800, 10), term = h.choice(t.term, [60, 36, 48, 72].map(function (m) { return [m, h.fill(t.months, { n: m })]; }));
  var rate = num(t.rate, 5.9, 0.1), quote = num(t.quote, 65, 0.1), last = num(t.last, 0, 10);
  root.appendChild(h.el('div', { className: 'hint' }, t.lastHint));
  function swap() { var r = mode() === 'rate'; rate.parentNode.style.display = r ? 'none' : ''; quote.parentNode.style.display = r ? '' : 'none'; }
  root.addEventListener('click', swap); swap();

  // Level payments; `end` is the part of the loan left for the final month. All in 10,000 won, r is yearly percent.
  function pay(loan, end, m, r) { var i = r / 1200; return i ? (loan - end * Math.pow(1 + i, -m)) * i / (1 - Math.pow(1 + i, -m)) : (loan - end) / m; }
  function find(loan, end, m, want) { var a = 0, b = 100; for (var k = 0; k < 60; k++) { var c = (a + b) / 2; if (pay(loan, end, m, c) < want) a = c; else b = c; } return (a + b) / 2; }

  h.button(t.go, function () {
    var P = +price.value, D = +down.value, m = term(), E = +last.value, L = P - D, back = mode() === 'rate', R = +rate.value, M = +quote.value;
    if (!(P > 0 && P <= 100000) || !(D >= 0) || !(E >= 0)) return h.say(t.bad);
    if (!(L > 0)) return h.say(t.noLoan);
    if (E >= L) return h.say(t.badLast);
    if (back) {
      if (!(M > 0)) return h.say(t.bad);
      if (M * m + E < L - 0.5) return h.say(t.low);
      R = Math.max(0, find(L, E, m, M)); if (R > 60) return h.say(t.high);
    } else { if (rate.value === '' || !(R >= 0 && R <= 60)) return h.say(t.badRate); M = pay(L, E, m, R); }
    var all = Math.max(0, M * m + E - L), shown = Math.round(R * 100) / 100, p = all / P * 100;
    var type = t.types.filter(function (x) { return p <= x[0]; })[0];
    h.result(function (r) {
      r.add('rtag', h.fill(back ? t.headRate : t.headPay, { p: n(P), l: n(L), m: m, q: M.toFixed(1) }));
      r.add('rname huge', back ? h.fill(t.year, { r: shown }) : h.fill(t.month, { n: n(M * 1e4) }));
      if (back) r.add('rname', R > HIGH ? t.dear : R >= LOW ? t.fair : t.cheap);
      r.row(t.interest, h.fill(t.man, { n: n(all) }), true);
      r.row(t.day, h.fill(t.won, { n: n(all * 1e4 / (m * 365 / 12)) }));
      r.row(t.total, h.fill(t.man, { n: n(D + M * m + E) }));
      if (E) r.row(t.end, h.fill(t.man, { n: n(E) }), true);
      if (R > 1) r.row(t.cut, h.fill(t.man, { n: n(all - (pay(L, E, m, R - 1) * m + E - L)) }));
      r.add('rname', type[1]);
      r.add('rtag', t.compare);
      [36, 48, 60, 72].forEach(function (k) { var q = pay(L, E, k, R); r.row(h.fill(t.months, { n: k }), h.fill(t.cmp, { a: (Math.round(q * 10) / 10).toLocaleString('ko-KR'), b: n(q * k + E - L) }), k === m); });
      r.add('rtag', h.fill(t.bench, { a: LOW, b: HIGH }));
      h.share(h.fill(back ? t.shareRate : t.sharePay, { p: n(P), m: m, i: n(all), r: shown }));
    });
  });
});
