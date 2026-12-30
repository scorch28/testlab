// Shared helpers for calculator pages. window.TOOL = { lang, t, data } is embedded by the build.
// All dates are UTC-midnight timestamps, so daylight saving never shifts a day.
function tool(run) {
  var T = window.TOOL, root = document.getElementById('tool'), out = document.getElementById('out'), shareBox = document.getElementById('sharebox');
  function el(tag, props, text) {
    var e = document.createElement(tag);
    for (var k in props || {}) e[k] = props[k];
    if (text != null) e.textContent = text;
    return e;
  }
  function fill(s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); }
  function field(label, input) {
    var l = el('label', { className: 'field' });
    l.appendChild(el('span', null, label));
    l.appendChild(input);
    root.appendChild(l);
    return input;
  }
  var fmt = {};
  var h = {
    t: T.t, data: T.data, el: el, fill: fill, field: field,
    today: function () { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); },
    iso: function (ms) { return new Date(ms).toISOString().slice(0, 10); },
    parse: function (s) { return /^\d{4}-\d\d-\d\d$/.test(s) ? Date.parse(s + 'T00:00:00Z') : null; },
    date: function (ms) {
      var other = new Date(ms).getUTCFullYear() !== 2027;
      var f = fmt[other] = fmt[other] || new Intl.DateTimeFormat(T.lang, { timeZone: 'UTC', year: other ? 'numeric' : undefined, month: /^(ko|ja|zh)/.test(T.lang) ? 'long' : 'short', day: 'numeric', weekday: 'short' });
      return f.format(ms);
    },
    slider: function (label, min, max, step, value, unit) {
      var box = el('label', { className: 'field' }), head = el('span', null, label), val = el('b');
      var i = el('input', { type: 'range', min: min, max: max, step: step });
      i.value = value;
      var show = function () { val.textContent = fill(unit, { n: i.value }); };
      i.oninput = show; show();
      head.appendChild(val); box.appendChild(head); box.appendChild(i); root.appendChild(box);
      return i;
    },
    choice: function (label, opts) {
      var cur = opts[0][0], box = el('div', { className: 'field' }), row = el('div', { className: 'choice' });
      box.appendChild(el('span', null, label));
      opts.forEach(function (o) {
        var b = el('button', { type: 'button', className: o[0] === cur ? 'on' : '' }, o[1]);
        b.setAttribute('aria-pressed', o[0] === cur);
        b.onclick = function () {
          cur = o[0];
          [].forEach.call(row.children, function (c) { c.className = c === b ? 'on' : ''; c.setAttribute('aria-pressed', c === b); });
        };
        row.appendChild(b);
      });
      box.appendChild(row); root.appendChild(box);
      return function () { return cur; };
    },
    button: function (text, fn) { var b = el('button', { type: 'button', className: 'btn', id: 'go' }, text); b.onclick = fn; root.appendChild(b); },
    say: function (m) { var s = document.getElementById('toast'); s.textContent = m; s.classList.add('on'); setTimeout(function () { s.classList.remove('on'); }, 1800); },
    share: function (text) { window.SHARE.text = text; shareBox.hidden = false; },
    result: function (draw) {
      if (window.track) track('tool_result');
      out.innerHTML = ''; out.hidden = false; shareBox.hidden = true;
      draw({
        add: function (cls, text) { out.appendChild(el('div', { className: cls }, text)); },
        bar: function (p) { var b = el('div', { className: 'bar' }), i = el('i'); i.style.width = Math.max(0, Math.min(1, p)) * 100 + '%'; b.appendChild(i); out.appendChild(b); },
        row: function (l, v, hot) { var r = el('div', { className: 'row' + (hot ? ' hot' : '') }); r.appendChild(el('span', null, l)); r.appendChild(el('b', null, v)); out.appendChild(r); },
        pick: function (big, a, b, c, hot) { var r = el('div', { className: 'pick' + (hot ? ' hot' : '') }); r.appendChild(el('b', null, big)); r.appendChild(el('strong', null, a)); r.appendChild(el('span', null, b)); r.appendChild(el('small', null, c)); out.appendChild(r); }
      });
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  run(h);
}
