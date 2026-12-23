tool(function (h) {
  var name = h.field(h.t.habit, h.el('input', { type: 'text', maxLength: 30, placeholder: h.t.ph }));
  var date = h.field(h.t.start, h.el('input', { type: 'date', value: h.iso(h.today()), min: '2020-01-01', max: '2099-12-31' }));
  h.button(h.t.go, function () {
    var s = h.parse(date.value);
    if (s === null) return h.say(h.t.need);
    var day = function (n) { return s + (n - 1) * 864e5; }; // day 1 is the start date
    var n = Math.round((h.today() - s) / 864e5) + 1;
    h.result(function (r) {
      r.add('rtag', h.t.main);
      r.add('rname', h.date(day(66)));
      r.add('rtag', n < 1 ? h.fill(h.t.before, { n: 1 - n }) : n > 66 ? h.t.done : h.fill(h.t.prog, { n: n, p: Math.round(n / 66 * 100) }));
      r.bar(n / 66);
      [3, 18, 66, 254].forEach(function (d) { r.row(h.t['d' + d] + ' · ' + h.fill(h.t.dn, { n: d }), h.date(day(d)), d === 66); });
      h.share(h.fill(h.t.share, { habit: name.value.trim() || h.t.def, date: h.date(day(66)) }));
    });
  });
});
