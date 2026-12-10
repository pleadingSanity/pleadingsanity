/* ============================================================
   PLEADING SANITY — THEME OF THE DAY + IMAGE OF THE DAY
   (ps-theme-day.js)
   The 16 themes and the NASA images EVOLVE: every day a different
   theme and a different space photo, the same for everyone that
   day, so the site feels alive and worth coming back to.

   - Deterministic by date (day-of-year % 16 for the theme,
     day-of-year % 6 for the image). No randomness, no tracking,
     no server call.
   - NOTHING is applied automatically. "Try it" is a tap: it sets
     data-ps-theme on <html> and saves the theme into the same
     localStorage the profile editor uses (ps-space-local-v1,
     merged — never overwriting the member's playlist, song,
     top-8, links or cover), so the profile system picks it up
     on the next load. "Surprise me" picks a random theme the
     same way.
   - Theme names and colours are Dola's 16, exactly as in
     css/ps-themes.css and js/ps-space.js. All 16 stay inside
     Shane's dark purple-pink direction.
   - Renders into [data-ps-theme-day] and [data-ps-image-day].
     If a container is absent, that half simply does nothing.
   ============================================================ */
(function () {
  'use strict';

  var THEMES = [
    { id: 'deep-space', name: 'Deep Space', s: ['#231A30', '#2F2440', '#E88FB8'] },
    { id: 'sanctuary-rose', name: 'Sanctuary Rose', s: ['#2B1A28', '#3C2437', '#E88FB8'] },
    { id: 'midnight-plum', name: 'Midnight Plum', s: ['#271A30', '#382644', '#B992D0'] },
    { id: 'cosmic-lavender', name: 'Cosmic Lavender', s: ['#231A35', '#342848', '#BFA8E8'] },
    { id: 'ocean-calm', name: 'Ocean Calm', s: ['#1A2630', '#243848', '#8FB8E8'] },
    { id: 'forest-calm', name: 'Forest Calm', s: ['#1A2923', '#243C34', '#8FE8B8'] },
    { id: 'sunset-blush', name: 'Sunset Blush', s: ['#2E1F28', '#402C38', '#E8B38F'] },
    { id: 'galaxy-ink', name: 'Galaxy Ink', s: ['#1E1A28', '#2F2840', '#D0B8E8'] },
    { id: 'velvet-night', name: 'Velvet Night', s: ['#241A28', '#36263C', '#E8A8C0'] },
    { id: 'deep-lilac-dusk', name: 'Deep Lilac Dusk', s: ['#251B33', '#37294A', '#C9A8E8'] },
    { id: 'mauve-shadow', name: 'Mauve Shadow', s: ['#2C1F38', '#3E2D50', '#D8B8E8'] },
    { id: 'blossom-dusk', name: 'Blossom Dusk', s: ['#2E1C2E', '#402840', '#E8A8D0'] },
    { id: 'grape-mist', name: 'Grape Mist', s: ['#281B35', '#3A294D', '#D4B8E8'] },
    { id: 'orchid-silence', name: 'Orchid Silence', s: ['#2A1C32', '#3C2A48', '#E0B8E8'] },
    { id: 'plum-veil', name: 'Plum Veil', s: ['#2B1C30', '#3D2A46', '#D8A8E8'] },
    { id: 'pink-mist', name: 'Pink Mist', s: ['#2F1E35', '#412C4B', '#E8B8D8'] }
  ];

  /* Real NASA public-domain photos, the same six the site already uses. */
  var IMAGES = [
    { src: 'https://images-assets.nasa.gov/image/PIA04921/PIA04921~large.jpg', name: 'Andromeda Galaxy', credit: 'NASA / JPL-Caltech' },
    { src: 'https://images-assets.nasa.gov/image/PIA25434/PIA25434~large.jpg', name: 'Orion, in infrared', credit: 'NASA / JPL-Caltech' },
    { src: 'https://images-assets.nasa.gov/image/PIA14096/PIA14096~large.jpg', name: 'NGC 2259', credit: 'NASA / JPL-Caltech' },
    { src: 'https://images-assets.nasa.gov/image/PIA04227/PIA04227~orig.jpg', name: 'Orion bow shock', credit: 'NASA / JPL-Caltech' },
    { src: 'https://images-assets.nasa.gov/image/PIA09262/PIA09262~large.jpg', name: 'Pink Pleiades', credit: 'NASA / JPL-Caltech' },
    { src: 'https://images-assets.nasa.gov/image/carina_nebula/carina_nebula~large.jpg', name: 'Carina Nebula — Cosmic Cliffs (JWST)', credit: 'NASA / ESA / CSA / STScI' }
  ];

  var SPACE_KEY = 'ps-space-local-v1';

  function dayOfYear(d) {
    var start = new Date(d.getFullYear(), 0, 0);
    return Math.floor((d - start) / 86400000);
  }

  function themeOfDay(d) { return THEMES[dayOfYear(d || new Date()) % THEMES.length]; }
  function imageOfDay(d) { return IMAGES[dayOfYear(d || new Date()) % IMAGES.length]; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* Save the theme the same way the profile editor does: merge it into
     the member's saved space, never wiping playlist / song / top-8. */
  function applyTheme(theme) {
    try { document.documentElement.setAttribute('data-ps-theme', theme.id); } catch (e) {}
    try {
      var raw = localStorage.getItem(SPACE_KEY);
      var d = raw ? JSON.parse(raw) : {};
      if (!d || typeof d !== 'object') d = {};
      d.theme = theme.id;
      localStorage.setItem(SPACE_KEY, JSON.stringify(d));
    } catch (e) { /* private mode — the theme still shows for this visit */ }
    try {
      document.dispatchEvent(new CustomEvent('ps-theme-day', { detail: { theme: theme.id } }));
    } catch (e) {}
  }

  function renderThemeDay(box) {
    var theme = themeOfDay();
    box.textContent = '';
    var h = el('h3', null, "Today's theme: " + theme.name);
    box.appendChild(h);
    var sw = el('span', 'ps-day-swatch');
    sw.setAttribute('aria-hidden', 'true');
    sw.style.background = 'linear-gradient(90deg, ' + theme.s[0] + ' 0%, ' + theme.s[1] + ' 50%, ' + theme.s[2] + ' 100%)';
    box.appendChild(sw);
    box.appendChild(el('p', null, 'A different theme every day. Try it — it saves to your profile, and you can change it any time.'));
    var tryBtn = el('button', 'ps-day-btn', 'Try ' + theme.name);
    tryBtn.type = 'button';
    tryBtn.addEventListener('click', function () {
      applyTheme(theme);
      tryBtn.textContent = theme.name + ' on — saved to your profile';
    });
    box.appendChild(tryBtn);
    var shuffle = el('button', 'ps-day-btn ghost', 'Surprise me');
    shuffle.type = 'button';
    shuffle.style.marginLeft = '8px';
    shuffle.addEventListener('click', function () {
      var pick = THEMES[Math.floor(Math.random() * THEMES.length)];
      applyTheme(pick);
      tryBtn.textContent = pick.name + ' on — saved to your profile';
      h.textContent = "Today's theme: " + theme.name + ' — you picked ' + pick.name;
    });
    box.appendChild(shuffle);
  }

  function renderImageDay(box) {
    var img = imageOfDay();
    box.textContent = '';
    var h = el('h3', null, "Today in space: " + img.name);
    box.appendChild(h);
    var picture = document.createElement('img');
    picture.className = 'ps-day-img';
    picture.src = img.src;
    picture.alt = img.name + ' — real NASA photo';
    picture.loading = 'lazy';
    picture.decoding = 'async';
    picture.onerror = function () { picture.style.display = 'none'; };
    box.appendChild(picture);
    box.appendChild(el('p', null, 'A different real NASA photo every day. ' + img.credit + ', public domain.'));
  }

  function init() {
    var themeBoxes = document.querySelectorAll('[data-ps-theme-day]');
    for (var i = 0; i < themeBoxes.length; i++) {
      try { renderThemeDay(themeBoxes[i]); } catch (e) {}
    }
    var imageBoxes = document.querySelectorAll('[data-ps-image-day]');
    for (var j = 0; j < imageBoxes.length; j++) {
      try { renderImageDay(imageBoxes[j]); } catch (e) {}
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.PSThemeDay = {
    themeOfDay: themeOfDay,
    imageOfDay: imageOfDay,
    applyTheme: applyTheme,
    THEMES: THEMES,
    IMAGES: IMAGES
  };
})();
