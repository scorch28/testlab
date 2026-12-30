// Quiz runner. window.TEST is embedded by the build.
(function () {
  var T = window.TEST;
  var root = document.getElementById('app');
  if (!T || !root) return;
  var picks = [];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function start() {
    document.getElementById('intro').hidden = true;
    root.hidden = false;
    picks = [];
    if (window.track) track('quiz_start');
    show(0);
    window.scrollTo(0, 0);
  }

  function show(i) {
    var q = T.questions[i];
    root.innerHTML = '';
    var bar = el('div', 'bar');
    var fill = el('i');
    fill.style.width = Math.round((i / T.questions.length) * 100) + '%';
    bar.appendChild(fill);
    root.appendChild(bar);
    root.appendChild(el('div', 'step', (i + 1) + ' / ' + T.questions.length));
    root.appendChild(el('div', 'q', q.q));
    q.a.forEach(function (text, j) {
      var b = el('button', 'opt', text);
      b.type = 'button';
      b.onclick = function () {
        picks[i] = T.answers[i][j];
        if (i + 1 < T.questions.length) show(i + 1);
        else finish();
      };
      root.appendChild(b);
    });
    if (i > 0) {
      var back = el('button', 'back', T.back);
      back.type = 'button';
      back.onclick = function () { show(i - 1); };
      root.appendChild(back);
    }
  }

  function finish() {
    if (T.bands) {
      var sum = picks.reduce(function (a, b) { return a + b; }, 0);
      return go(T.bands.filter(function (b) { return sum >= b[0]; })[0][1]);
    }
    // strict: the first (most cautious) result in the order wins if it was picked even once.
    if (T.strict) return go(T.order.filter(function (k) { return picks.indexOf(k) >= 0; })[0]);
    // "key!" decides the result by itself, whatever the other answers say.
    var must = picks.filter(function (r) { return /!$/.test(r); })[0];
    if (must) return go(must.slice(0, -1));
    var score = {};
    picks.forEach(function (r) { score[r] = (score[r] || 0) + 1; });
    var best = T.order[0];
    T.order.forEach(function (k) {
      if ((score[k] || 0) > (score[best] || 0)) best = k;
    });
    go(best);
  }

  function go(best) {
    if (window.track) track('quiz_finish');
    var qs = location.search ? location.search + '&me=1' : '?me=1';
    location.href = 'r/' + best + '/' + qs;
  }

  document.getElementById('start').onclick = start;
})();
