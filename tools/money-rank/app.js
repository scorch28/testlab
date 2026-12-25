tool(function (h) {
  var t = h.t, root = document.getElementById('tool'), out = document.getElementById('out'), box = document.getElementById('sharebox');
  // Share (%) of wage jobs per monthly pay bracket, by age (2024 wage statistics, table 7). Columns follow t.pays.
  var PAY = [
    [61.2, 17.2, 14, 5.7, 1.2, 0.4, 0.2, 0.1, 0, 0], [25.2, 12, 29.4, 23.9, 6.2, 1.7, 0.8, 0.5, 0.1, 0.1],
    [7.4, 4.9, 24.2, 34.8, 16.2, 6.1, 3, 2.4, 0.8, 0.3], [5.4, 4, 16.4, 29, 20.9, 11.1, 5.1, 4.2, 2.5, 1.3],
    [5.7, 4.7, 14.6, 20.9, 17.9, 13.5, 7.8, 6.3, 4.5, 4.1], [6.5, 5.7, 15.7, 16.6, 13.4, 12.4, 10, 8.1, 5.4, 6.3],
    [7.4, 6.8, 17.9, 15.8, 10.7, 9.3, 8.9, 9.9, 5.6, 7.7], [8.6, 8, 20.2, 16.7, 9.4, 7.3, 6.3, 9.3, 5.8, 8.4],
    [10.6, 9.9, 21.9, 17.6, 8.8, 6.4, 4.5, 6.9, 6.1, 7.2], [13.9, 14.3, 28, 18.3, 7.8, 5.1, 3.2, 3.3, 2.9, 3.3],
    [19.8, 17.2, 31.7, 16, 5.5, 3, 1.8, 1.9, 1.1, 2], [48.6, 14.5, 22.7, 7.2, 2.1, 1.3, 0.7, 0.8, 0.6, 1.5],
    [12.2, 8.4, 20.9, 20.1, 11.7, 7.8, 5.3, 5.6, 3.7, 4.3] // all ages
  ];
  var PAY_AT = [0, 1020, 1800, 3000, 4200, 5400, 6600, 7800, 9600, 12000]; // bracket starts x 12 months, in 10,000 won
  // Median monthly pay [men, women, all] by age (table 8). Last row: all ages.
  var SEX = [[64, 60, 62], [222, 205, 210], [296, 272, 284], [353, 306, 333], [410, 311, 372], [461, 290, 389], [479, 266, 368], [455, 249, 324], [394, 231, 287], [280, 200, 230], [233, 149, 200], [166, 58, 90], [344, 240, 288]];
  // Household survey 2026: net worth distribution (table 1-2), medians by household size (tables 8 and 9).
  var NET = [2.7, 25.9, 15.9, 11.8, 8.4, 6.3, 8.3, 8, 12.7], NET_AT = [-1e9, 0, 1e4, 2e4, 3e4, 4e4, 5e4, 7e4, 1e5];
  var SUM_AT = [0, 3000, 5000, 7000, 9000, 12000, 15000];
  var HOME_SUM = [2835, 5378, 9152, 11328, 10683], HOME_NET = [8100, 29100, 40450, 48184, 40158];
  // Medians by region in the order of t.places; the last one is the whole country (tables 5-3 and 5-2).
  var PLACE_SUM = [5915, 4809, 5089, 5160, 5078, 5908, 6269, 8828, 6745, 5157, 5939, 5939, 5177, 5207, 5023, 5773, 6247, 5833];
  var PLACE_NET = [28000, 19500, 19348, 19100, 21600, 23900, 28221, 50821, 32035, 21814, 24464, 21110, 20200, 20499, 21200, 20203, 26300, 24260];

  var steps = [
    ['age', t.qAge, t.ages, t.ageHint], ['sex', t.qSex, t.sexes], ['pay', t.qPay, t.pays, t.payHint],
    ['place', t.qPlace, t.places], ['home', t.qHome, t.homes], ['sum', t.qSum, t.sums, t.sumHint], ['net', t.qNet, t.nets, t.netHint]
  ];
  var me = {};
  // Someone living alone is not asked for the family total.
  function step(i, d) { i += d; return steps[i] && steps[i][0] === 'sum' && me.home === 0 ? i + d : i; }

  function money(v) {
    var e = Math.floor(v / 1e4), m = v % 1e4;
    return (e ? e + '억' + (m ? ' ' : '원') : '') + (m ? m.toLocaleString('ko-KR') + '만원' : '');
  }
  function above(d, i) { return d.slice(i + 1).reduce(function (a, b) { return a + b; }, 0); }
  function rank(d, i) {
    var a = Math.min(100, Math.floor(above(d, i) + 1e-6) + 1), b = Math.min(100, Math.max(a, Math.round(above(d, i) + d[i])));
    return b === 1 ? t.one : a === b ? a + '등' : h.fill(t.rank, { a: a, b: b });
  }
  function low(d, i) { return 100 - above(d, i) - d[i] / 2; } // middle of the bracket, share of people below
  function vs(at, i, mid) { return at[i] > mid ? t.up : i + 1 < at.length && at[i + 1] <= mid ? t.down : t.near; }

  function show(i, moved) {
    var s = steps[i];
    root.innerHTML = ''; root.hidden = false; out.hidden = true; box.hidden = true;
    var bar = h.el('div', { className: 'bar' }), fill = h.el('i');
    fill.style.width = i / steps.length * 100 + '%';
    bar.appendChild(fill); root.appendChild(bar);
    root.appendChild(h.el('div', { className: 'q slim' }, s[1]));
    if (s[3]) root.appendChild(h.el('div', { className: 'hint' }, s[3]));
    var g = h.el('div', { className: 'cards' + (s[2].length > 14 ? ' three' : '') });
    s[2].forEach(function (name, j) {
      var b = h.el('button', { type: 'button', className: 'opt' }, name);
      b.onclick = function () { me[s[0]] = j; var n = step(i, 1); steps[n] ? show(n, true) : finish(); };
      g.appendChild(b);
    });
    root.appendChild(g);
    if (i) { var k = h.el('button', { type: 'button', className: 'back' }, t.back); k.onclick = function () { show(step(i, -1), true); }; root.appendChild(k); }
    else root.appendChild(h.el('p', { className: 'meta' }, t.privacy));
    if (moved) root.scrollIntoView({ block: 'start' });
  }

  function finish() {
    var d = PAY[me.age], p = low(d, me.pay), n = low(NET, me.net), age = me.age < 12 ? t.ages[me.age] : t.all;
    var home = t.homes[me.home], place = me.place < 17 ? t.places[me.place] : t.nation;
    var type = t.types[p < 50 && n < 50 ? 'start' : p - n >= 15 ? 'flow' : n - p >= 15 ? 'quiet' : p >= 50 && n >= 50 ? 'high' : 'mid'];
    root.hidden = true;
    h.result(function (r) {
      r.add('rtag', h.fill(t.head, { age: age }));
      r.add('rname huge', rank(d, me.pay));
      r.bar(p / 100);
      r.add('rname', type[0]);
      r.add('rtag', type[1]);
      r.row(t.netRank, rank(NET, me.net), true);
      var sm = SEX[me.age][me.sex] * 12;
      r.row(h.fill(t.sexRow, { who: age + ' ' + (t.men[me.sex] || '직장인'), m: money(sm) }), vs(PAY_AT, me.pay, sm));
      // Living alone skips the family income question, so there is nothing to compare there.
      if (me.home) r.row(h.fill(t.placeSum, { place: place, m: money(PLACE_SUM[me.place]) }), vs(SUM_AT, me.sum, PLACE_SUM[me.place]));
      r.row(h.fill(t.placeNet, { place: place, m: money(PLACE_NET[me.place]) }), vs(NET_AT, me.net, PLACE_NET[me.place]));
      if (me.home < 5) {
        if (me.home) r.row(h.fill(t.homeSum, { home: home, m: money(HOME_SUM[me.home]) }), vs(SUM_AT, me.sum, HOME_SUM[me.home]));
        r.row(h.fill(t.homeNet, { home: home, m: money(HOME_NET[me.home]) }), vs(NET_AT, me.net, HOME_NET[me.home]));
      }
      h.share(h.fill(t.share, { age: age, type: type[0].replace(/^\S+ /, '') }));
    });
    var b = h.el('button', { type: 'button', className: 'back' }, t.again);
    b.onclick = function () { me = {}; show(0, true); };
    out.appendChild(b);
  }
  show(0);
});
