/* Header "Awards & Recognition" link (see css/nav-awards.css)
   Click → dark veil spreads out from the link, the title flies to where the
   awards page shows it, then index-option-7.html (4 cards) opens. */
(function () {
  'use strict';

  var links = document.querySelectorAll('[data-awards-link]');
  if (!links.length) return;
  var leaving = false;

  function go(link, e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // new tab: browser handles it
    e.preventDefault();
    if (leaving) return;
    leaving = true;

    var href = link.getAttribute('href');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var vw = window.innerWidth;
    var vh = window.innerHeight;

    // veil grows from the clicked link
    var lr = link.getBoundingClientRect();
    var ox = lr.left + lr.width / 2;
    var oy = lr.top + lr.height / 2;
    var veil = document.createElement('div');
    veil.className = 'nav-awards-veil';
    veil.style.setProperty('--ox', ox + 'px');
    veil.style.setProperty('--oy', oy + 'px');
    veil.style.setProperty('--r', Math.ceil(Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy))) + 'px');

    var fly = document.createElement('div');
    fly.className = 'nav-awards-fly';
    fly.innerHTML = 'Awards &amp; <em>Recognition</em>';
    document.body.appendChild(veil);
    document.body.appendChild(fly);

    // final spot = .awards3__title on index-option-7.html (same numbers as js/hero-awards.js)
    var inSection = vw >= 1280 ? 65 : 65 + (1280 - vw) * 0.107;
    var toTop = vw >= 1100
      ? Math.max(0, (vh - 662) / 2) + inSection
      : Math.min(140, Math.max(80, vw * 0.10));
    var fr = fly.getBoundingClientRect();
    var toLeft = (vw - fr.width) / 2;

    // start on top of the link text (FLIP)
    var s = Math.min(1, (parseFloat(getComputedStyle(link).fontSize) || 14) / 24);
    var sx = lr.left - toLeft;
    var sy = (lr.top + lr.height / 2) - (toTop + fr.height * s / 2);
    fly.style.left = toLeft + 'px';
    fly.style.top = toTop + 'px';
    fly.style.transform = 'translate(' + sx + 'px,' + sy + 'px) scale(' + s + ')';

    void veil.offsetHeight;                               // commit start state
    fly.getBoundingClientRect();
    veil.classList.add('is-up');
    fly.style.transform = 'translate(0,0) scale(1)';

    setTimeout(function () { window.location.href = href; }, reduce ? 50 : 1050);
  }

  Array.prototype.forEach.call(links, function (link) {
    link.addEventListener('click', function (e) { go(link, e); });
  });

  // back from the awards page (bfcache): clear the transition
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return;
    leaving = false;
    document.querySelectorAll('.nav-awards-veil, .nav-awards-fly').forEach(function (n) { n.remove(); });
  });
})();
