// ==============================================================
// PLEADING SANITY — ONE-TAP SIGN IN (configured OAuth providers)
// Shows a button for each provider switched on in Netlify →
// Identity. The return trip is finished by /js/auth.js on load.
//
// HONESTY RULE: a button is only ever shown for a provider Netlify
// Identity reports as enabled. When NO provider is enabled we do NOT
// render dead buttons — we render a plain panel saying social sign-in
// is not switched on yet, with the exact dashboard steps for Shane.
// When Identity itself cannot be reached we say that instead of
// claiming providers are off (we cannot know from here).
// ==============================================================

import { getSettings, oauthLogin } from '/js/vendor/netlify-identity.js';

const PROVIDERS = [
  ['google', 'Continue with Google', 'G'],
  ['github', 'Continue with GitHub', 'Gh'],
  ['gitlab', 'Continue with GitLab', 'Gl'],
  ['bitbucket', 'Continue with Bitbucket', 'Bb'],
  ['facebook', 'Continue with Facebook', 'f'],
];

// Exact steps for the site owner — shown only when no provider is on.
const ENABLE_STEPS = `Social sign-in isn't switched on yet — sign in with email below, it works the same.`
  + `<br><br><strong>For Shane (one-time, in the Netlify dashboard):</strong> Site settings → Identity → External providers → enable Google, Facebook and GitHub, then redeploy the site. The buttons will appear here on their own once that is done — nothing in the code needs changing.`;

export async function mountOAuth(container, { beforeRedirect } = {}) {
  if (!container || container.dataset.oauthMounted) return;
  container.dataset.oauthMounted = '1';
  let enabled = {};
  let reachable = true;
  try {
    const settings = await getSettings();
    // Netlify Identity exposes configured providers as "external". Keep the
    // older shape for deployments that still return "providers".
    enabled = settings.providers || settings.external || {};
  } catch {
    reachable = false; // Identity not reachable — email sign-in still works
  }
  const available = PROVIDERS.filter(([id]) => Boolean(enabled[id]));
  if (!available.length) {
    container.innerHTML = `
    <div class="notice info" role="status">
      <p style="margin:0">${reachable ? ENABLE_STEPS : 'Social sign-in could not be checked just now — the sign-in service did not answer. Sign in with email below, it works the same.'}</p>
    </div>
    <div class="divider">or with email</div>`;
    return;
  }
  container.innerHTML = `
    <div class="oauth-row">
      ${available.map(([id, label, icon]) => `<button type="button" class="sbtn ghost block" data-oauth="${id}"><span aria-hidden="true">${icon}</span> ${label}</button>`).join('')}
    </div>
    <div class="divider">or with email</div>`;
  container.addEventListener('click', (e) => {
    const b = e.target.closest('[data-oauth]');
    if (!b) return;
    beforeRedirect?.();
    const next = new URLSearchParams(location.search).get('next') || new URLSearchParams(location.search).get('redirect');
    if (next) { try { localStorage.setItem('ps-next', next); } catch { /* storage blocked */ } }
    oauthLogin(b.dataset.oauth);
  });
}
