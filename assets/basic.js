/* The simple version of the page, for browsers that cannot run the full site. Old JavaScript only. */
(function () {
  var W = window, D = document, L = [['en', 'English'], ['tr', 'Türkçe'], ['zh', '中文'], ['ar', 'العربية'], ['es', 'Español']], ie = D.documentMode;
  function id(x) { return D.getElementById(x); }
  function get(o, k) { var p = k.split('.'), i; for (i = 0; i < p.length && o; i++) { o = o[p[i]]; } return o; }
  function el(tag, text, cls) { var e = D.createElement(tag); if (text) { e.appendChild(D.createTextNode(text)); } if (cls) { e.className = cls; } return e; }
  function load(l, cb) {
    if (W.CWR_DATA && W.CWR_DATA['i18n/' + l]) { cb(W.CWR_DATA['i18n/' + l]); return; }
    var s = D.createElement('script'); s.charset = 'utf-8'; s.src = 'assets/web/i18n-' + l + '.js'; s.onload = function () { cb(W.CWR_DATA['i18n/' + l]); }; D.getElementsByTagName('head')[0].appendChild(s);
  }
  function show(l) {
    load(l, function (d) {
      var i, v, box, a, all = D.querySelectorAll('[data-t]'); D.documentElement.lang = l === 'zh' ? 'zh-Hans' : l; D.body.dir = l === 'ar' ? 'rtl' : 'ltr'; D.title = 'Cool Within Reach: ' + d.hero.h;
      for (i = 0; i < all.length; i++) { v = get(d, all[i].getAttribute('data-t')); if (typeof v === 'string') { all[i].textContent = all[i].getAttribute('data-short') === null ? v : v.split(' ')[0]; } }
      box = id('basic-note'); box.innerHTML = ''; box.appendChild(el('p', d.basic.a)); box.appendChild(el('p', d.basic.b)); if (ie) { a = el('a', d.basic.edge, 'btn'); a.href = 'microsoft-edge:' + W.location.href; box.appendChild(a); }
      for (i = 0; i < L.length; i++) { id('blang-' + L[i][0]).className = L[i][0] === l ? 'on' : ''; }
    });
  }
  function start() {
    var top = id('langs'), i, b, m, s, e, pics = D.querySelectorAll('.bpic'); top.innerHTML = '';
    for (i = 0; i < L.length; i++) { b = el('button', L[i][1]); b.type = 'button'; b.id = 'blang-' + L[i][0]; b.onclick = (function (l) { return function () { show(l); }; }(L[i][0])); top.appendChild(b); }
    m = el('div'); m.id = 'basic-note'; s = id('top'); s.insertBefore(m, s.firstChild);
    if (!W.CWR_NOPICS) { for (i = 0; i < pics.length; i++) { e = D.createElement('img'); e.src = 'assets/basic/' + pics[i].getAttribute('data-pic') + '.jpg'; e.alt = ''; pics[i].appendChild(e); if (i === 0) { pics[i].appendChild(el('p', '\u00A9 OpenStreetMap contributors', 'bev')); } } }
    m = (W.location.search.match(/[?&]lang=(\w\w)/) || [])[1] || (W.navigator.language || W.navigator.userLanguage || 'en').slice(0, 2).toLowerCase(); show(/^(en|tr|zh|ar|es)$/.test(m) ? m : 'en');
  }
  if (D.body && id('paper')) { start(); } else { D.addEventListener('DOMContentLoaded', start); }
}());
