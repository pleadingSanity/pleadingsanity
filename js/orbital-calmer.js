/* Orbital Calmer View — Phase 1A + alignment
 * Persists a low-glow, static alternative for people overwhelmed by motion.
 * Applies both html.calm-view and body.ps-calm so every existing CSS/JS rule matches.
 * No network calls, no analytics, no personal data. Key: localStorage.ps-calm.
 */
(function () {
  'use strict';
  var KEY = 'ps-calm';
  var root = document.documentElement;
  var body = document.body;

  function stored() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }

  function paint(on) {
    root.classList.toggle('calm-view', on);
    if (body) body.classList.toggle('ps-calm', on);
    var btn = document.getElementById('orbitalCalmToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = 'Calmer view: ' + (on ? 'On' : 'Off');
    }
  }

  var prefersReduced = false;
  try {
    prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { prefersReduced = false; }

  paint(stored() || (prefersReduced && !localStorage.getItem(KEY)));

  document.addEventListener('DOMContentLoaded', function () {
    body = document.body;
    paint(stored() || (prefersReduced && !localStorage.getItem(KEY)));
    var btn = document.getElementById('orbitalCalmToggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = !stored();
      try { localStorage.setItem(KEY, next ? '1' : '0'); } catch (e) {}
      paint(next);
    });
  });
})();
