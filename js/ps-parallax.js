/* P.S Space Journey — parallax scrolling.
   Background photo layers drift at different speeds as you scroll,
   so it feels like travelling through space. Elements marked
   [data-ps-parallax] drift gently too. Static fallback: nothing
   moves under prefers-reduced-motion or in Calmer View
   (body.ps-calm). No tracking, no network calls, no layout work
   beyond a transform on scroll (rAF-throttled, passive listener). */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var layers = Array.prototype.slice.call(document.querySelectorAll('.ps-journey-layer'));
  var floats = Array.prototype.slice.call(document.querySelectorAll('[data-ps-parallax]'));
  if (!layers.length && !floats.length) return;

  function isCalm() {
    return document.body.classList.contains('ps-calm');
  }
  function render() {
    if (reduce.matches || isCalm()) {
      layers.forEach(function (l) { l.style.transform = ''; });
      floats.forEach(function (f) { f.style.transform = ''; });
      return;
    }
    var y = window.scrollY || window.pageYOffset || 0;
    layers.forEach(function (l) {
      var s = parseFloat(l.getAttribute('data-ps-speed') || '0.1', 10);
      if (!isFinite(s)) s = 0.1;
      l.style.transform = 'translate3d(0,' + Math.round(y * s) + 'px,0)';
    });
    floats.forEach(function (f) {
      var r = f.getBoundingClientRect();
      var off = (r.top + r.height / 2 - window.innerHeight / 2) * -0.04;
      f.style.transform = 'translate3d(0,' + Math.round(off) + 'px,0)';
    });
  }
  var ticking = false;
  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; render(); });
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  if (reduce.addEventListener) reduce.addEventListener('change', render);
  /* Calmer View toggles flip body.ps-calm — re-render after the click. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && (t.id === 'atmosphereToggle' || t.id === 'orbitalCalmToggle')) {
      window.setTimeout(render, 60);
    }
  });
  render();
})();
