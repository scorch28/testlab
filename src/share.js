// Result page: share + "my result" state. window.SHARE is embedded by the build.
(function () {
  var S = window.SHARE;
  if (!S) return;
  var mine = /[?&]me=1/.test(location.search);
  document.querySelectorAll('[data-mine]').forEach(function (e) { e.hidden = !mine; });
  document.querySelectorAll('[data-visitor]').forEach(function (e) { e.hidden = mine; });

  var toast = document.getElementById('toast');
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('on');
    setTimeout(function () { toast.classList.remove('on'); }, 1800);
  }
  function copy() {
    if (window.track) track('share_tap', { method: 'copy' });
    var done = function () { say(S.copied); };
    if (navigator.clipboard) navigator.clipboard.writeText(S.copy || S.url).then(done, fallback);
    else fallback();
    function fallback() {
      var t = document.createElement('textarea');
      t.value = S.copy || S.url;
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); done(); } catch (e) { say(S.url); }
      t.remove();
    }
  }
  var shareBtn = document.getElementById('share');
  if (shareBtn) shareBtn.onclick = function () {
    if (navigator.share) { if (window.track) track('share_tap', { method: 'share' }); navigator.share({ title: S.title, text: S.text, url: S.url }).catch(function () {}); }
    else copy();
  };
  var copyBtn = document.getElementById('copy');
  if (copyBtn) copyBtn.onclick = copy;
})();
