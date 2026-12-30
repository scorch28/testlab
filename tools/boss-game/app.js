// Hold to slack off, let go before the boss turns round. One second held = one office minute.
tool(function (h) {
  var t = h.t, el = h.el, root = document.getElementById('tool'), out = document.getElementById('out');
  var WON = 2880000 / (209 * 60); // median monthly pay / monthly paid minutes
  var GRACE = 0.09; // seconds; a finger leaving the glass arrives a little late
  var vs = Math.min(999, parseInt((/[?&]vs=(\d{1,4})(?:&|$)/.exec(location.search) || [])[1], 10) || 0);
  var best = 0;
  try { best = +localStorage.getItem('boss-best') || 0; } catch (e) {}

  var stage = el('div', { className: 'stage', tabIndex: 0 });
  stage.setAttribute('role', 'button');
  stage.setAttribute('aria-label', t.hold);
  stage.innerHTML = '<div class="hud"><b></b><small></small></div>' +
    '<svg viewBox="0 0 320 300" aria-hidden="true">' +
    '<rect width="320" height="190" fill="#dfe8f5"/><rect x="18" y="20" width="84" height="66" rx="6" fill="#aad4ff" stroke="#fff" stroke-width="6"/><path d="M60 20v66" stroke="#fff" stroke-width="5"/>' +
    '<rect y="190" width="320" height="110" fill="#c9b18f"/>' +
    '<g class="boss"><path d="M104 190c0-44 24-62 56-62s56 18 56 62z" fill="#39465c"/>' +
    '<circle cx="110" cy="88" r="10" fill="#f0c19b"/><circle cx="210" cy="88" r="10" fill="#f0c19b"/><circle cx="160" cy="84" r="50" fill="#f5cda9"/>' +
    '<g class="back"><path d="M110 88a50 54 0 0 1 100 0c0 32-22 46-50 46s-50-14-50-46z" fill="#33302e"/><ellipse cx="160" cy="62" rx="20" ry="13" fill="#f5cda9"/></g>' +
    '<g class="face"><path d="M111 76c4-30 26-44 49-44s45 14 49 44c-12-16-28-22-49-22s-37 6-49 22z" fill="#33302e"/>' +
    '<path d="M126 74l24 9M194 74l-24 9" stroke="#33302e" stroke-width="6" stroke-linecap="round"/><circle cx="140" cy="92" r="10" fill="#fff"/><circle cx="180" cy="92" r="10" fill="#fff"/><circle cx="140" cy="94" r="5" fill="#111"/><circle cx="180" cy="94" r="5" fill="#111"/>' +
    '<path d="M144 118q16-10 32 0" fill="none" stroke="#7a3b2a" stroke-width="5" stroke-linecap="round"/><path d="M152 134h16l-3 10 5 32-10 12-10-12 5-32z" fill="#d93a3a"/></g></g>' +
    '<g class="q"><circle cx="98" cy="40" r="24" fill="#ffd23f"/><text x="98" y="52" text-anchor="middle" font-size="34" font-weight="900" fill="#1c1c1e">?</text></g>' +
    '<rect y="180" width="320" height="16" fill="#8d7352"/>' +
    '<g class="pc"><rect x="86" y="188" width="148" height="92" rx="9" fill="#22252d"/><rect x="146" y="280" width="28" height="20" fill="#22252d"/>' +
    '<g class="work"><rect x="94" y="196" width="132" height="76" fill="#fff"/><path d="M94 196h132v14H94z" fill="#1f7a45"/><path d="M94 225h132M94 240h132M94 255h132M127 210v62M160 210v62M193 210v62" stroke="#c9d3cc" stroke-width="2"/></g>' +
    '<g class="play"><rect x="94" y="196" width="132" height="76" fill="#26124f"/><text x="160" y="252" text-anchor="middle" font-size="46">🎮</text></g></g></svg>' +
    '<div class="msg"></div>';
  root.appendChild(stage);
  var score = stage.querySelector('.hud b'), side = stage.querySelector('.hud small'), msg = stage.querySelector('.msg');

  var on = false, down = false, got, clock, mode, left, feint, last, seen;
  function cls() { stage.className = 'stage ' + mode + (down && on ? ' holding' : ''); }
  function say(big, small) { msg.textContent = ''; if (big) msg.appendChild(el('b', null, big)); if (small) msg.appendChild(el('span', null, small)); msg.hidden = !big; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function hud() {
    score.textContent = h.fill(t.min, { n: Math.floor(got) });
    side.textContent = vs ? h.fill(t.goal, { n: vs }) : best ? h.fill(t.best, { n: best }) : t.scale;
  }
  function enter(m) {
    var k = Math.min(1, clock / 35); // hardest after 35 seconds; most first rounds end around then
    mode = m; seen = 0;
    if (m === 'away') left = rnd(0.9 - 0.4 * k, 3 - 1.2 * k);
    if (m === 'warn') { left = rnd(0.6 - 0.42 * k, 0.8 - 0.48 * k); feint = Math.random() < 0.15 + 0.15 * k; }
    if (m === 'look') left = rnd(0.7, 1.5);
    cls();
  }
  function ready() {
    on = false; down = false; got = 0; clock = 0; mode = 'away'; cls(); hud();
    stage.hidden = false; out.hidden = true; document.getElementById('sharebox').hidden = true;
    say(t.how, vs ? h.fill(t.vs, { n: vs }) : t.tap);
  }
  function begin() {
    on = true; got = 0; clock = 0; say(''); enter('away'); left = Math.max(left, 1.6); last = performance.now();
    if (window.track) track('game_start', { challenged: vs ? 'yes' : 'no' });
    requestAnimationFrame(frame);
  }
  function frame(now) {
    if (!on) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    clock += dt; left -= dt;
    if (mode === 'look') {
      seen = down ? seen + dt : 0;
      if (seen > GRACE) return over();
    } else if (down) got += dt;
    if (left <= 0) enter(mode === 'away' ? 'warn' : mode === 'warn' && !feint ? 'look' : 'away');
    hud();
    requestAnimationFrame(frame);
  }
  function over() {
    on = false; down = false; mode = 'look caught'; cls(); hud(); say(t.caught);
    if (navigator.vibrate) navigator.vibrate(180);
    if (window.track) track('game_over', { minutes: Math.floor(got) });
    setTimeout(finish, 1100);
  }
  function finish() {
    var n = Math.floor(got), m = Math.round(n * WON).toLocaleString('ko-KR'), record = n > best;
    if (record) { best = n; try { localStorage.setItem('boss-best', n); } catch (e) {} }
    stage.hidden = true;
    h.result(function (r) {
      r.add('rtag', t.head);
      r.add('rname huge', h.fill(t.min, { n: n }));
      r.add('rname', t.ranks.filter(function (x) { return n >= x[0]; })[0][1]);
      if (vs) r.row(h.fill(n > vs ? t.win : n < vs ? t.lose : t.tie, { n: Math.abs(n - vs) }), h.fill(t.goal, { n: vs }), n > vs);
      r.row(t.money, h.fill(t.won, { n: m }), true);
      r.row(record ? t.new : t.scale, h.fill(t.best, { n: best }));
    });
    var b = el('button', { type: 'button', className: 'btn line' }, t.again);
    b.onclick = function () { ready(); root.scrollIntoView({ block: 'start' }); };
    out.appendChild(b);
    window.SHARE.url = window.SHARE.url.split('?')[0] + '?vs=' + n;
    h.share(h.fill(t.share, { n: n, m: m }));
    window.SHARE.copy = window.SHARE.text + '\n' + window.SHARE.url;
    document.getElementById('share').textContent = t.dare;
    document.getElementById('copy').textContent = t.copy;
  }
  function press(e) {
    if (e.button) return;
    e.preventDefault();
    if (mode.indexOf('caught') > 0) return;
    if (stage.setPointerCapture && e.pointerId != null) try { stage.setPointerCapture(e.pointerId); } catch (x) {}
    down = true;
    if (!on) begin();
    cls();
  }
  function lift() { if (down) { down = false; cls(); } }
  stage.addEventListener('pointerdown', press);
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(function (n) { stage.addEventListener(n, lift); });
  stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  stage.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { if (e.repeat) e.preventDefault(); else press(e); } });
  stage.addEventListener('keyup', lift);
  document.addEventListener('visibilitychange', lift);
  if (vs && window.track) track('challenge_open');
  ready();
});
