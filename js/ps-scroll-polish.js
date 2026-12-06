/* ps-scroll-polish.js — Pleading Sanity calm scroll polish.
   (Named ps-scroll-polish so it never collides with js/cosmic-scroll.js,
   the CosmicScroll feed component — that file is untouched.)
   1. Smooth scrolling for same-page anchor links (reduced-motion: jump).
   2. A very gentle parallax (max 10px) on [data-ps-parallax] images.
   Nothing spins, flashes or moves fast. Disabled entirely when the
   visitor prefers reduced motion. rAF-throttled, passive listener. */
(function () {
  'use strict';

  var reduced = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* keep reduced false */ }

  /* 1. Smooth same-page anchors. */
  function initAnchors() {
    if (reduced) return;
    var links = document.querySelectorAll('a[href^="#"]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (ev) {
        var id = this.getAttribute('href');
        if (!id || id.length < 2) return;
        var target = document.getElementById(id.slice(1));
        if (!target) return;
        ev.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (typeof history.replaceState === 'function') {
          history.replaceState(null, '', id);
        }
      });
    }
  }

  /* 2. Gentle parallax: the image drifts a few pixels as you scroll past. */
  var items = [];
  function collect() {
    items = [];
    var nodes = document.querySelectorAll('[data-ps-parallax]');
    for (var i = 0; i < nodes.length; i++) items.push(nodes[i]);
  }

  var ticking = false;
  function update() {
    ticking = false;
    if (reduced) return;
    var vh = window.innerHeight || 800;
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) continue;
      /* -10px at top of viewport, +10px at bottom: slow, subtle drift. */
      var progress = (r.top + r.height / 2) / vh - 0.5;
      var shift = Math.max(-10, Math.min(10, progress * 20));
      el.style.transform = 'translateY(' + shift.toFixed(1) + 'px)';
    }
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  function init() {
    initAnchors();
    collect();
    if (!items.length || reduced) return;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
