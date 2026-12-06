// Stardust Dash — catch stars, dodge silly worries. Canvas, DPR-aware, keyboard + touch.
(function () {
 'use strict';
 var GID = 'stardust-dash', PS = window.PSGames;
 var W = 360, H = 480; // logical playfield
 var cv = document.getElementById('cv'), ctx = cv.getContext('2d');
 var stage = document.getElementById('stage'), overlay = document.getElementById('overlay');
 var elScore = document.getElementById('score'), elLives = document.getElementById('lives'), elCombo = document.getElementById('combo');
 var elStatus = document.getElementById('status'), startBtn = document.getElementById('startBtn'), pauseBtn = document.getElementById('pauseBtn');
 var ovTitle = document.getElementById('ovTitle'), ovText = document.getElementById('ovText');
 var reduced = PS.reducedMotion();
 try { document.getElementById('yr').textContent = new Date().getFullYear(); } catch (e) { /* no-op */ }
 PS.mountBar(document.getElementById('psBar'), GID);

 var THOUGHTS = ['Did I leave the oven on?', 'Replying “you too” to the waiter', 'Did I reply-all?', 'That thing I said in 2009',
 'Is everyone staring?', 'Why did I wave back at no one?', 'Forgot why I walked in here', 'One more tab can’t hurt',
 'Was that email rude?', 'Is today Tuesday?', 'Accidentally liked a 2014 photo', 'Did I mute myself?', 'What if the wifi dies?',
 'Everyone heard my stomach'];
 var HIT_QUIPS = ['Worry dodged… nearly.', 'Oof. Brains do that.', 'Just a silly thought. It floats away.', 'Shake it off, stardust.'];

 var dpr = 1, k = 1, running = false, paused = false, over = false, last = 0, raf = 0;
 var campaign = { completed: 0 };
 try { campaign = JSON.parse(localStorage.getItem('ps-progress-stardust-campaign')) || campaign; } catch (e) {}
 campaign = { completed: Math.max(0, Math.min(30, Math.floor(Number(campaign.completed) || 0))) };
 var levelSelect = document.getElementById('dash-level');
 var stageLevel = 1, TARGET_LEVELS = 30;
 function worldFor(n) {
 if (n <= 10) return { name: 'Nebula Drift', drift: 0, sky: '#0b0f19' };
 if (n <= 20) return { name: 'Aurora Rush', drift: 36, sky: '#071820' };
 return { name: 'Silver Storm', drift: 64, sky: '#10141c' };
 }
 function paintLevels() {
 var chosen = Number(levelSelect.value) || Math.min(TARGET_LEVELS, campaign.completed + 1);
 levelSelect.innerHTML = '';
 for (var n = 1; n <= TARGET_LEVELS; n++) {
 var option = document.createElement('option'); option.value = n;
 option.textContent = 'Level ' + n + ' · ' + worldFor(n).name + ' · ' + (6 + n * 2) + ' stars';
 option.disabled = n > campaign.completed + 1; levelSelect.appendChild(option);
 }
 levelSelect.value = Math.min(chosen, campaign.completed + 1, TARGET_LEVELS);
 }
 function saveCampaign() {
 try { localStorage.setItem('ps-progress-stardust-campaign', JSON.stringify(campaign)); }
 catch (e) { say('Device storage is unavailable. Keep this page open to keep playing.'); }
 window.dispatchEvent(new CustomEvent('psgames:update'));
 }
 window.addEventListener('ps-progress-sync', function (e) {
 if (!e.detail.includes('stardust-campaign')) return;
 try { campaign = JSON.parse(localStorage.getItem('ps-progress-stardust-campaign')) || campaign; } catch (err) {}
 campaign = { completed: Math.max(0, Math.min(30, Math.floor(Number(campaign.completed) || 0))) };
 if (!running) paintLevels();
 });
 paintLevels();
 var st, keys = { l: false, r: false }, pointerX = null;
 var stars = []; // background
 for (var i = 0; i < 40; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.6 + .4, v: 8 + Math.random() * 20 });

 function fresh() {
 return { x: W / 2, y: H - 52, score: 0, lives: 3, combo: 0, max: 0, t: 0, spawn: 0.6, items: [], hurt: 0, caught: 0 };
 }
 st = fresh();

 function resize() {
 var r = stage.getBoundingClientRect();
 dpr = Math.min(window.devicePixelRatio || 1, 2);
 cv.width = Math.round(r.width * dpr);
 cv.height = Math.round(r.height * dpr);
 k = r.width / W;
 ctx.setTransform(dpr * k, 0, 0, dpr * (r.height / H), 0, 0);
 if (!running) draw();
 }
 window.addEventListener('resize', resize);

 function say(msg) { elStatus.textContent = msg; }
 function hud() {
 elScore.textContent = st.score;
 document.getElementById('dash-target').textContent = 'Level ' + stageLevel + ' · ' + st.caught + ' / ' + (6 + stageLevel * 2) + ' stars';
 elLives.textContent = String(st.lives); elLives.setAttribute('aria-label', st.lives + ' lives');
 elCombo.textContent = '×' + PS.multiplier(st.combo) + (st.combo > 1 ? ' (' + st.combo + ')' : '');
 }

 function speedNow() {
 var cap = reduced ? 230 : 340;
 return Math.min(cap, 95 + stageLevel * 9 + st.t * 2);
 }
 function addItem() {
 var r = Math.random(), it = { y: -30, rot: Math.random() * 6 };
 if (r < 0.04 && st.lives < 3) { it.type = 'heart'; it.w = 26; }
 else if (r < 0.5) { it.type = 'star'; it.w = 28; }
 else {
 it.type = 'thought'; it.text = THOUGHTS[Math.floor(Math.random() * THOUGHTS.length)];
 ctx.font = '600 13px system-ui,sans-serif';
 it.w = Math.min(W - 16, ctx.measureText(it.text).width + 22);
 }
 it.x = 8 + it.w / 2 + Math.random() * (W - 16 - it.w);
 it.v = speedNow() * (0.85 + Math.random() * 0.3);
 it.vx = (Math.random() < 0.5 ? -1 : 1) * worldFor(stageLevel).drift * (0.4 + Math.random() * 0.6);
 if (stageLevel % 10 === 0 && Math.random() < 0.18) { it.boss = true; it.w = 42; it.type = 'star'; }
 st.items.push(it);
 }

 function update(dt) {
 st.t += dt;
 var sp = 330;
 if (keys.l) st.x -= sp * dt;
 if (keys.r) st.x += sp * dt;
 if (pointerX !== null) st.x += (pointerX - st.x) * Math.min(1, dt * 18);
 st.x = Math.max(24, Math.min(W - 24, st.x));
 st.hurt = Math.max(0, st.hurt - dt);
 st.spawn -= dt;
 if (st.spawn <= 0) { addItem(); st.spawn = Math.max(0.28, 0.85 - st.t * 0.01) * (0.7 + Math.random() * 0.6); }
 for (var i = st.items.length - 1; i >= 0; i--) {
 var it = st.items[i];
 it.y += it.v * dt; it.x += (it.vx || 0) * dt; it.rot += dt * 2;
 if (it.x < it.w / 2 + 8 || it.x > W - it.w / 2 - 8) it.vx = -(it.vx || 0);
 var h = it.type === 'thought' ? 26 : 26;
 var hitY = Math.abs(it.y - st.y) < (h / 2 + 16);
 var hitX = Math.abs(it.x - st.x) < (it.w / 2 + 16 - (it.type === 'thought' ? 6 : 0));
 if (hitY && hitX) {
 st.items.splice(i, 1);
 if (it.type === 'thought') {
 if (st.hurt <= 0) {
 st.lives--; st.combo = 0; st.hurt = 1.2; hud();
 PS.sfx('miss'); PS.buzz(40);
 if (st.lives > 0) { say(HIT_QUIPS[Math.floor(Math.random() * HIT_QUIPS.length)] + ' ' + st.lives + ' ' + (st.lives === 1 ? 'life' : 'lives') + ' left.'); }
 else { return endGame(); }
 }
 } else if (it.type === 'heart') {
 st.lives = Math.min(3, st.lives + 1); hud(); say('A kind thought. One life returns.'); PS.pop('+1', pt(it.x, it.y), 'gold'); PS.sfx('level');
 } else {
 st.combo++; st.max = Math.max(st.max, st.combo); st.caught += it.boss ? 3 : 1;
 var m = PS.multiplier(st.combo), gain = 10 * m;
 st.score += gain; hud();
 var p = pt(it.x, it.y);
 PS.pop('+' + gain + (m > 1 ? ' ×' + m : ''), p, m > 1 ? 'combo' : '');
 PS.burst(p.x, p.y, { count: m > 1 ? 22 : 10 });
 PS.sfx('good', Math.min(7, st.combo));
 if (st.caught >= 6 + stageLevel * 2) { completeLevel(); return; }
 if (st.combo === 5 || st.combo === 10 || st.combo === 20) say(st.combo + ' in a row! ' + PS.quip('combo'));
 }
 } else if (it.y > H + 40) {
 st.items.splice(i, 1);
 if (it.type === 'star' && st.combo > 0) { st.combo = 0; hud(); }
 }
 }
 }
 function pt(x, y) { var r = cv.getBoundingClientRect(); return { x: r.left + x * r.width / W, y: r.top + y * r.height / H }; }

 function starPath(x, y, r, rot) {
 ctx.beginPath();
 for (var i = 0; i < 10; i++) {
 var a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
 ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
 }
 ctx.closePath();
 }
 function rrect(x, y, w, h, r) {
 ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
 ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
 }
 function draw() {
 ctx.clearRect(0, 0, W, H);
 ctx.fillStyle = worldFor(stageLevel).sky;
 ctx.fillRect(0, 0, W, H);
 ctx.fillStyle = '#e8eef7';
 stars.forEach(function (s) { ctx.globalAlpha = .35 + s.s / 4; ctx.fillRect(s.x, s.y, s.s, s.s); });
 ctx.globalAlpha = 1;
 st.items.forEach(function (it) {
 if (it.type === 'star') {
 ctx.save(); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = reduced ? 0 : 14; ctx.fillStyle = it.boss ? '#00fff0' : '#f59e0b';
 starPath(it.x, it.y, it.boss ? 22 : 14, reduced ? 0 : it.rot * 0.5); ctx.fill(); ctx.restore();
 } else if (it.type === 'heart') {
 ctx.save(); ctx.shadowColor = '#00fff0'; ctx.shadowBlur = reduced ? 0 : 12; ctx.fillStyle = '#00fff0';
 ctx.beginPath(); ctx.arc(it.x, it.y, 12, 0, Math.PI * 2); ctx.fill(); ctx.restore();
 } else {
 ctx.save(); ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 10;
 rrect(it.x - it.w / 2, it.y - 13, it.w, 26, 13);
 ctx.fillStyle = 'rgba(11,15,25,.92)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#f59e0b'; ctx.stroke(); ctx.shadowBlur = 0;
 ctx.fillStyle = '#e8eef7'; ctx.font = '600 12px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillText(it.text, it.x, it.y + 1, it.w - 12); ctx.restore();
 }
 });
 // player: glowing orb
 var blink = st.hurt > 0 && Math.floor(st.hurt * 10) % 2 === 0;
 if (!blink) {
 ctx.save(); ctx.shadowColor = '#00fff0'; ctx.shadowBlur = 20;
 var g = ctx.createRadialGradient(st.x - 5, st.y - 5, 2, st.x, st.y, 18);
 g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#00fff0'); g.addColorStop(1, '#f59e0b');
 ctx.fillStyle = g; ctx.beginPath(); ctx.arc(st.x, st.y, 16, 0, Math.PI * 2); ctx.fill(); ctx.restore();
 ctx.fillStyle = '#0b0f19'; ctx.fillRect(st.x - 6, st.y - 4, 3, 5); ctx.fillRect(st.x + 3, st.y - 4, 3, 5);
 ctx.fillRect(st.x - 5, st.y + 5, 10, 2);
 }
 }

 function frame(ts) {
 raf = 0;
 if (!running || paused) return;
 var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
 if (!reduced) stars.forEach(function (s) { s.y += s.v * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } });
 update(dt); draw();
 if (running && !paused) raf = requestAnimationFrame(frame);
 }
 function completeLevel() {
 running = false; pauseBtn.disabled = true; levelSelect.disabled = false;
 campaign.completed = Math.max(campaign.completed, stageLevel);
 saveCampaign();
 var reward = PS.award(GID, st.score, { level: stageLevel, maxCombo: st.max });
 // Weekly completion was never marked: award() records XP/best/badges
 // but markWeekly() is a separate call (cf. Sanity Solitaire win(),
 // sanity-solitaire.html:609, which calls both record() and markWeekly()).
 PS.markWeekly(GID);
 paintLevels();
 levelSelect.value = Math.min(TARGET_LEVELS, stageLevel + 1);
 say('Level ' + stageLevel + ' complete. +' + reward.xp + ' XP. Progress saved on this device.');
 showOverlay(stageLevel === TARGET_LEVELS ? 'All 30 levels complete!' : worldFor(stageLevel).name + ' · level ' + stageLevel + ' complete',
 st.score + ' points · +' + reward.xp + ' XP. Take a break or keep exploring.', stageLevel === TARGET_LEVELS ? 'Play again' : 'Next level');
 PS.confetti();
 }

 function showOverlay(title, text, btn) {
 ovTitle.textContent = title; ovText.textContent = text; startBtn.textContent = btn;
 overlay.hidden = false; startBtn.focus({ preventScroll: true });
 }
 function start() {
 stageLevel = Math.max(1, Math.min(TARGET_LEVELS, Number(levelSelect.value), campaign.completed + 1));
 levelSelect.disabled = true;
 st = fresh(); over = false; running = true; paused = false; pointerX = null;
 PS.startSession(GID);
 overlay.hidden = true; pauseBtn.disabled = false; pauseBtn.textContent = 'Pause';
 hud(); say(worldFor(stageLevel).name + '. ' + PS.quip('start')); cv.focus && cv.blur(); last = performance.now();
 if (!raf) raf = requestAnimationFrame(frame);
 }
 function endGame() {
 running = false; over = true; levelSelect.disabled = false; pauseBtn.disabled = true;
 var r = PS.award(GID, st.score, { level: stageLevel, maxCombo: st.max });
 PS.markWeekly(GID); // see completeLevel() above: a finished run counts for the weekly challenge
 draw();
 var extra = (r.newBest ? ' New personal best!' : '') + (r.newBadges.length ? ' Badge: ' + r.newBadges.join(', ') + '.' : '');
 say('Round over. Score ' + st.score + ', best combo ' + st.max + '. +' + r.xp + ' XP. Another round is waiting.' + extra);
 PS.confetti();
 PS.sfx('good', st.max);
 if (window.PSVoice) PSVoice.speak('Round done. You stayed with it.');
 showOverlay(r.newBest ? ' New best!' : 'Round complete', 'Score ' + st.score + ' · Best combo ' + st.max + ' · +' + r.xp + ' XP. Another round is waiting.', ' Dash again');
 }
 function setPause(p) {
 if (!running || over) return;
 paused = p; pauseBtn.textContent = p ? 'Resume' : 'Pause';
 if (p) { cancelAnimationFrame(raf); raf = 0; keys.l = keys.r = false; pointerX = null; say('Paused. Take a breath.'); showOverlay('Paused', 'Breathe in, and out. Resume whenever you are ready.', 'Resume'); }
 else { overlay.hidden = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); say('Back in the dash!'); }
 }

 startBtn.addEventListener('click', function () { if (paused) setPause(false); else start(); });
 pauseBtn.addEventListener('click', function () { setPause(!paused); });
 document.addEventListener('visibilitychange', function () { if (document.hidden && running && !paused) setPause(true); });

 document.addEventListener('keydown', function (e) {
 if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
 var key = e.key;
 if (key === 'ArrowLeft' || key === 'a' || key === 'A') { keys.l = true; if (running) e.preventDefault(); }
 else if (key === 'ArrowRight' || key === 'd' || key === 'D') { keys.r = true; if (running) e.preventDefault(); }
 else if ((key === 'p' || key === 'P' || key === 'Escape') && running) { setPause(key === 'Escape' ? true : !paused); }
 else if (key === ' ' && running && document.activeElement && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); setPause(!paused); }
 if (running && !paused) pointerX = null;
 });
 document.addEventListener('keyup', function (e) {
 var key = e.key;
 if (key === 'ArrowLeft' || key === 'a' || key === 'A') keys.l = false;
 if (key === 'ArrowRight' || key === 'd' || key === 'D') keys.r = false;
 });
 window.addEventListener('blur', function () { keys.l = keys.r = false; });

 // pointer / touch drag on the canvas
 function px(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * W; }
 cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); pointerX = px(e); e.preventDefault(); });
 cv.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'touch') pointerX = px(e); });
 function drop() { pointerX = null; }
 cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

 // on-screen hold buttons
 [['leftBtn', 'l'], ['rightBtn', 'r']].forEach(function (p) {
 var b = document.getElementById(p[0]);
 b.addEventListener('pointerdown', function (e) { keys[p[1]] = true; pointerX = null; e.preventDefault(); });
 ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (ev) { b.addEventListener(ev, function () { keys[p[1]] = false; }); });
 b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { keys[p[1]] = true; e.preventDefault(); } });
 b.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') keys[p[1]] = false; });
 });

 resize(); hud();
})();
