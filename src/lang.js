// Runs in <head>. window.LANGS = { cur, fallback, alt: { lang: url } } is embedded by the build.
// Sends a first-time visitor to the page in their browser language; a manual choice always wins.
(function () {
  var L = window.LANGS;
  if (!L) return;
  var pref = null;
  try { pref = localStorage.getItem('lang'); } catch (e) {}
  // Link-preview fetchers and search crawlers must see the page they asked for.
  if (/bot|mediapartners|google-inspectiontool|crawl|spider|slurp|yeti|daum|facebookexternalhit|kakaotalk|preview|whatsapp|telegram|line\//i.test(navigator.userAgent)) return;
  var want = pref;
  if (!want) {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length && !want; i++) {
      var tag = String(list[i]).toLowerCase();
      // Taiwan, Hong Kong and Macau read Traditional Chinese; every other zh-* gets Simplified.
      var code = /^zh-(tw|hk|mo|hant)/.test(tag) ? 'zh-tw' : tag.slice(0, 2);
      if (L.alt[code]) want = code;
    }
    if (!want) want = L.fallback;
  }
  if (want !== L.cur && L.alt[want]) location.replace(L.alt[want] + location.search + location.hash);
})();
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('a[data-lang]') : null;
  if (!a) return;
  try { localStorage.setItem('lang', a.getAttribute('data-lang')); } catch (err) {}
});
