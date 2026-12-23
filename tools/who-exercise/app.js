tool(function (h) {
  var t = h.t;
  var mod = h.slider(t.mod, 0, 420, 10, 60, t.min);
  var vig = h.slider(t.vig, 0, 240, 5, 0, t.min);
  var str = h.slider(t.str, 0, 7, 1, 0, t.days);
  h.button(t.go, function () {
    var eq = +mod.value + 2 * +vig.value, days = +str.value;
    var score = Math.floor(70 * Math.min(1, eq / 150) + 30 * Math.min(1, days / 2));
    var pass = eq >= 150 && days >= 2;
    var level = pass ? (eq > 300 ? t.l4 : t.l3) : score >= 70 ? t.l2 : score >= 20 ? t.l1 : t.l0;
    h.result(function (r) {
      r.add('rname', h.fill(t.score, { n: score }));
      r.add('rtag', level);
      r.bar(score / 100);
      r.row(t.aero, h.fill(t.aeroV, { n: eq }), eq >= 150);
      r.row(t.str, h.fill(t.strV, { n: days }), days >= 2);
      if (eq < 150) r.row(t.gap, h.fill(t.gapV, { n: Math.ceil((150 - eq) / 5) }));
      if (days < 2) r.row(t.sgap, h.fill(t.sgapV, { n: 2 - days }));
      r.add('tip', pass ? t.ok : t.some);
      h.share(h.fill(t.share, { n: score, l: level }));
    });
  });
});
