/* Equaliser and playback settings for P.S audio files only.
   The Web Audio graph is created only after a tap, and only once
   AudioContext.state is already "running", so a suspended context
   cannot silence the phone. YouTube embeds are never connected. */
import { EQ_BANDS, EQ_PRESETS, clampGain, presetGains } from "/js/music-catalog.js";

const KEY = "ps-music-desk-v1";
const root = document.getElementById("ps-music-desk");

function read() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch (error) {
    return {};
  }
}

function defaults() {
  return {
    eqOn: false,
    preset: "flat",
    bands: presetGains("flat"),
    bass: 0,
    loudness: false,
    crossfade: 0,
    speed: 1,
    shuffle: true,
    repeat: "off",
    sleepMin: 0,
    autoplayNext: true,
    visualiser: false,
    theme: "teal"
  };
}

let settings = { ...defaults(), ...read() };
if (!Array.isArray(settings.bands) || settings.bands.length !== EQ_BANDS.length) settings.bands = presetGains(settings.preset);

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (error) { /* private mode */ }
  document.dispatchEvent(new CustomEvent("ps-music-desk", { detail: settings }));
  applyElementSettings();
  paintViz();
}

let ctx = null;
let nodes = [];
let sleepTimer = 0;
const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function audios() {
  return ["ps-app-audio", "track"].map((id) => document.getElementById(id)).filter(Boolean);
}

function applyElementSettings() {
  const speed = Math.max(0.5, Math.min(1.5, Number(settings.speed) || 1));
  for (const audio of audios()) {
    try { audio.playbackRate = speed; } catch (error) { /* not ready */ }
  }
  document.documentElement.dataset.deskTheme = settings.theme === "amber" ? "amber" : "teal";
}

function status(text) {
  const node = document.getElementById("ps-desk-status");
  if (node) node.textContent = text;
}

function armSleep() {
  window.clearTimeout(sleepTimer);
  const minutes = Number(settings.sleepMin) || 0;
  if (minutes <= 0) return;
  sleepTimer = window.setTimeout(() => {
    document.dispatchEvent(new CustomEvent("ps-audio-stop"));
    status("Sleep timer stopped playback.");
  }, minutes * 60 * 1000);
}

function buildGraph(audio) {
  if (!ctx || ctx.state !== "running") return false;
  if (audio.dataset.psEq === "1") return true;
  const source = ctx.createMediaElementSource(audio);
  const bass = ctx.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 80;
  const bands = EQ_BANDS.map((freq) => {
    const filter = ctx.createBiquadFilter();
    filter.type = "peaking";
    filter.frequency.value = freq;
    filter.Q.value = 1;
    return filter;
  });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 12;
  comp.ratio.value = 2;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  const gain = ctx.createGain();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 64;
  let chain = source;
  chain.connect(bass);
  chain = bass;
  for (const filter of bands) {
    chain.connect(filter);
    chain = filter;
  }
  chain.connect(comp);
  comp.connect(gain);
  gain.connect(analyser);
  analyser.connect(ctx.destination);
  nodes.push({ audio, bass, bands, comp, gain, analyser });
  audio.dataset.psEq = "1";
  return true;
}

function applyGraph() {
  for (const node of nodes) {
    node.bass.gain.value = settings.eqOn ? clampGain(settings.bass) : 0;
    node.bands.forEach((filter, index) => {
      filter.gain.value = settings.eqOn ? clampGain(settings.bands[index]) : 0;
    });
    node.comp.ratio.value = settings.eqOn && settings.loudness ? 3 : 1;
    node.gain.gain.value = 1;
  }
}

async function enableEq() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) {
    settings.eqOn = false;
    status("This browser has no equaliser. P.S tracks keep playing directly.");
    save();
    return;
  }
  if (!ctx) ctx = new AC();
  if (ctx.state !== "running") {
    try { await ctx.resume(); } catch (error) { /* stay direct */ }
  }
  if (ctx.state !== "running") {
    settings.eqOn = false;
    const box = document.querySelector("[data-desk='eq']");
    if (box) box.checked = false;
    status("The equaliser did not start. Sound stays on the normal player so the phone is not silenced.");
    save();
    return;
  }
  let armed = false;
  for (const audio of audios()) armed = buildGraph(audio) || armed;
  if (!armed) {
    status("Press play on a P.S track, then turn the equaliser on. YouTube videos cannot be equalised.");
    return;
  }
  applyGraph();
  status(settings.eqOn
    ? "Equaliser is on for P.S audio files. YouTube embeds are unchanged. Refresh the page to leave the equaliser."
    : "Equaliser set flat. Refresh the page if you want the original direct player.");
}

function paintViz() {
  const viz = document.getElementById("ps-desk-viz");
  if (!viz) return;
  const playing = audios().some((audio) => !audio.paused && !audio.ended);
  viz.classList.toggle("is-live", !!(settings.visualiser && playing && !reduceMotion && !nodes.length));
  const live = nodes.find((node) => settings.eqOn && settings.visualiser && !reduceMotion && !document.hidden);
  if (!live) return;
  const data = new Uint8Array(live.analyser.frequencyBinCount);
  live.analyser.getByteFrequencyData(data);
  const bars = viz.querySelectorAll("i");
  bars.forEach((bar, index) => {
    const value = data[index] || 0;
    bar.style.height = Math.max(15, Math.round((value / 255) * 100)) + "%";
  });
  if (settings.visualiser && settings.eqOn) requestAnimationFrame(paintViz);
}

// Pause the visualiser when the tab is hidden (battery + Calmer View);
// resume it when the tab comes back, if the equaliser is still on.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && settings.visualiser && settings.eqOn) requestAnimationFrame(paintViz);
});

function boot() {
  const preset = root.querySelector("[data-desk='preset']");
  const eq = root.querySelector("[data-desk='eq']");
  const bass = root.querySelector("[data-desk='bass']");
  const loud = root.querySelector("[data-desk='loudness']");
  const fade = root.querySelector("[data-desk='crossfade']");
  const speed = root.querySelector("[data-desk='speed']");
  const shuffleBox = root.querySelector("[data-desk='shuffle']");
  const repeat = root.querySelector("[data-desk='repeat']");
  const sleep = root.querySelector("[data-desk='sleep']");
  const autoplay = root.querySelector("[data-desk='autoplay']");
  const viz = root.querySelector("[data-desk='visualiser']");
  const theme = root.querySelector("[data-desk='theme']");
  const bands = root.querySelectorAll("[data-band]");

  function sync() {
    if (preset) preset.value = EQ_PRESETS[settings.preset] ? settings.preset : "flat";
    if (eq) eq.checked = !!settings.eqOn;
    if (bass) bass.value = String(settings.bass || 0);
    if (loud) loud.checked = !!settings.loudness;
    if (fade) fade.value = String(settings.crossfade || 0);
    if (speed) speed.value = String(settings.speed || 1);
    if (shuffleBox) shuffleBox.checked = settings.shuffle !== false;
    if (repeat) repeat.value = settings.repeat || "off";
    if (sleep) sleep.value = String(settings.sleepMin || 0);
    if (autoplay) autoplay.checked = settings.autoplayNext !== false;
    if (viz) viz.checked = !!settings.visualiser;
    if (theme) theme.value = settings.theme === "amber" ? "amber" : "teal";
    bands.forEach((input) => {
      const index = Number(input.getAttribute("data-band"));
      input.value = String(settings.bands[index] || 0);
    });
  }

  if (preset) preset.addEventListener("change", () => {
    settings.preset = preset.value;
    settings.bands = presetGains(preset.value);
    if (preset.value === "bass-boost") settings.bass = 4;
    sync();
    save();
    applyGraph();
  });
  if (eq) eq.addEventListener("change", async () => {
    settings.eqOn = eq.checked;
    save();
    if (settings.eqOn) await enableEq();
    else {
      applyGraph();
      status("Equaliser flat. It still sits on P.S audio until you refresh. YouTube is never equalised.");
    }
  });
  bands.forEach((input) => input.addEventListener("input", () => {
    const index = Number(input.getAttribute("data-band"));
    settings.bands[index] = clampGain(input.value);
    settings.preset = "flat";
    save();
    applyGraph();
  }));
  if (bass) bass.addEventListener("input", () => { settings.bass = clampGain(bass.value); save(); applyGraph(); });
  if (loud) loud.addEventListener("change", () => { settings.loudness = loud.checked; save(); applyGraph(); });
  if (fade) fade.addEventListener("input", () => { settings.crossfade = Math.max(0, Math.min(12, Number(fade.value) || 0)); save(); });
  if (speed) speed.addEventListener("input", () => { settings.speed = Math.max(0.5, Math.min(1.5, Number(speed.value) || 1)); save(); });
  if (shuffleBox) shuffleBox.addEventListener("change", () => { settings.shuffle = shuffleBox.checked; save(); });
  if (repeat) repeat.addEventListener("change", () => { settings.repeat = repeat.value; save(); });
  if (sleep) sleep.addEventListener("change", () => { settings.sleepMin = Number(sleep.value) || 0; save(); armSleep(); });
  if (autoplay) autoplay.addEventListener("change", () => { settings.autoplayNext = autoplay.checked; save(); });
  if (viz) viz.addEventListener("change", () => {
    settings.visualiser = viz.checked;
    save();
    if (settings.visualiser && settings.eqOn) paintViz();
  });
  if (theme) theme.addEventListener("change", () => { settings.theme = theme.value; save(); });

  document.addEventListener("play", (event) => {
    const target = event.target;
    if (!target || target.tagName !== "AUDIO") return;
    applyElementSettings();
    if (settings.eqOn && target.dataset.psEq !== "1") enableEq();
    paintViz();
  }, true);
  document.addEventListener("pointerdown", () => {
    if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
  }, true);

  sync();
  applyElementSettings();
  armSleep();
  status("Equaliser off. P.S tracks play directly. YouTube embeds cannot be equalised from this page.");
}

if (root) boot();
