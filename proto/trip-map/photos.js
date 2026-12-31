/* Reads only the date and place written inside a photo. Nothing is sent anywhere. */
window.Photos = (function () {
  'use strict';
  function tiff(v, o, end) {
    var le = v.getUint16(o) === 0x4949, u16 = function (p) { return v.getUint16(p, le); }, u32 = function (p) { return v.getUint32(p, le); };
    if (u16(o + 2) !== 42) return null; var out = {};
    function ifd(p, f) { if (p + 2 > end) return; var n = u16(p); for (var i = 0; i < n && p + 14 + i * 12 <= end; i++) { var e = p + 2 + i * 12; f(u16(e), e, u32(e + 4)); } }
    function str(e, n) { var p = n > 4 ? o + u32(e + 8) : e + 8, s = ''; for (var i = 0; i < n - 1 && p + i < end; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; }
    function rat(e) { var p = o + u32(e + 8), r = []; if (p + 24 > end) return null; for (var i = 0; i < 3; i++) { var d = u32(p + i * 8 + 4); r.push(d ? u32(p + i * 8) / d : 0); } return r[0] + r[1] / 60 + r[2] / 3600; }
    ifd(o + u32(o + 4), function (tag, e, n) {
      if (tag === 0x132 && !out.d) out.d = str(e, n);
      if (tag === 0x8769) ifd(o + u32(e + 8), function (t, e2, n2) { if (t === 0x9003) out.d = str(e2, n2); });
      if (tag === 0x8825) { out.slot = 1; var g = {}; ifd(o + u32(e + 8), function (t, e2, n2) { if (t === 1) g.a = str(e2, n2); if (t === 2) g.lat = rat(e2); if (t === 3) g.b = str(e2, n2); if (t === 4) g.lon = rat(e2); }); if (g.lat != null && g.lon != null && (g.lat || g.lon)) { out.lat = g.a === 'S' ? -g.lat : g.lat; out.lon = g.b === 'W' ? -g.lon : g.lon; } }
    });
    return out;
  }
  function read(file) {
    return file.slice(0, 262144).arrayBuffer().then(function (b) {
      var v = new DataView(b), n = b.byteLength, r = null;
      for (var i = 0; i < n - 14; i++) if (v.getUint32(i) === 0x45786966 && v.getUint16(i + 4) === 0) { var m = v.getUint16(i + 6); if (m === 0x4949 || m === 0x4D4D) { try { r = tiff(v, i + 6, n); } catch (e) { r = null; } if (r) break; } }
      r = r || {}; var d = r.d && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(r.d);
      if (!d) { d = /(20\d\d)(\d\d)(\d\d)[_-]?(\d\d)(\d\d)/.exec(file.name); }
      r.t = d ? new Date(+d[1], d[2] - 1, +d[3], +d[4], +d[5]) : new Date(file.lastModified); return r;
    }).catch(function (e) { return { fail: e.name || 'error' }; });
  }
  async function walk(dir, out) { for await (var h of dir.values()) { if (h.kind === 'directory') { if (h.name[0] !== '.') await walk(h, out); } else if (/\.(jpe?g|heic|heif)$/i.test(h.name)) out.push(h); } return out; }
  async function readAll(list, step) {
    var out = [], done = 0, none = 0, wiped = 0, dated = 0, failed = 0, why = '', i = 0;
    async function work() { while (i < list.length) { if (!out.length && done >= 40) return; var h = list[i++], r = await read(h.getFile ? await h.getFile() : h); done++; if (r.lat != null && r.t) out.push(r); else { none++; if (r.fail) { failed++; why = r.fail; } else if (r.slot) wiped++; else if (r.d) dated++; } if (done % 10 === 0 || done === list.length) step(done, list.length, out.length); } }
    await Promise.all([work(), work(), work(), work()]); return { photos: out, total: done, none: none, wiped: wiped, dated: dated, failed: failed, why: why };
  }
  return { read: read, walk: walk, readAll: readAll };
})();
