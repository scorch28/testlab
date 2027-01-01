// Runs in <head>. window.LANGS = { cur, fallback, alt: { lang: url } } is embedded by the build.
// A manual language choice always wins.
(function () {
  var L = window.LANGS;
  if (!L) return;
  var pref = null;
  try { pref = localStorage.getItem('lang'); } catch (e) {}
  // Link-preview fetchers and search crawlers must see the page they asked for.
  if (/bot|mediapartners|google-inspectiontool|crawl|spider|slurp|yeti|daum|facebookexternalhit|kakaotalk|preview|whatsapp|telegram|line\//i.test(navigator.userAgent)) return;
  var want = pref;
  // Korean readers are taken to the Korean page; everyone else stays on the page they opened.
  if (!want) {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    want = list.some(function (x) { return /^ko/i.test(String(x)); }) ? 'ko' : L.cur;
  }
  if (want !== L.cur && L.alt[want]) location.replace(L.alt[want] + location.search + location.hash);
})();
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('a[data-lang]') : null;
  if (!a) return;
  try { localStorage.setItem('lang', a.getAttribute('data-lang')); } catch (err) {}
});
