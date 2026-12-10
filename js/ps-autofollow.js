// ==============================================================
// PLEADING SANITY — AUTO-FOLLOW (Shane + Pleading Sanity accounts)
// Runs once per member, on first successful sign-in (js/auth.js
// afterSignIn) and again when onboarding finishes (onboarding.html
// loads this module). Idempotent — never sends a duplicate request.
//
// WHAT IS REAL, AND WHAT IS NOT — read this before changing it:
// • REAL (in-site): a friend request to Shane's Pleading Sanity
//   profile, via POST /api/friends { action: "request" }. The
//   backend has a FRIENDS system (friends table, request/accept),
//   not a one-way follow system, so "follow Shane here" means a
//   friend request Shane accepts. The server answers "friends" or
//   "outgoing" if one already exists, so re-runs are harmless.
//   The owner's username comes from GET /api/owner-public (public profile
//   fields only). If the database is down the request is skipped
//   and retried on the next sign-in — sign-in never waits on it.
// • NOT REAL (outside the site): no website can press Follow on
//   TikTok, Facebook, YouTube, LinkedIn or X for you — those apps
//   don't allow it. So the six accounts below are added to the
//   member's own "Following" list on this site (localStorage
//   ps-following-v1) and rendered with real links: the member taps
//   through and hits Follow in each app. The list says so plainly.
// • Sign-out wipes localStorage by design (js/auth.js signOut), so
//   the done-flags clear too. Re-running after the next sign-in is
//   safe: the friend request is idempotent server-side.
// ==============================================================

const FOLLOW_KEY = 'ps-following-v1';
const DONE_KEY = 'ps-autofollow-done-v1';

// Shane's main accounts + Pleading Sanity accounts. URLs are the real
// public links: Facebook Page, TikTok main + clips, YouTube, LinkedIn, X.
export const FOLLOW_ACCOUNTS = [
  { id: 'facebook-page', network: 'Facebook', handle: 'Pleading Sanity', label: 'Pleading Sanity — Facebook Page', url: 'https://www.facebook.com/profile.php?id=100092677673379' },
  { id: 'tiktok-main', network: 'TikTok', handle: '@shanecooper021', label: 'Shane on TikTok', url: 'https://www.tiktok.com/@shanecooper021' },
  { id: 'tiktok-clips', network: 'TikTok', handle: '@psmw421', label: 'P.S clips on TikTok', url: 'https://www.tiktok.com/@psmw421' },
  { id: 'youtube', network: 'YouTube', handle: '@thecreatormma5440', label: 'The Creator MMA on YouTube', url: 'https://www.youtube.com/@thecreatormma5440' },
  { id: 'linkedin', network: 'LinkedIn', handle: 'Shane Cooper', label: 'Shane on LinkedIn', url: 'https://www.linkedin.com/in/shane-cooper-1aab7713b/' },
  { id: 'x', network: 'X', handle: '@PleadingSanity1', label: 'Pleading Sanity on X', url: 'https://x.com/PleadingSanity1' },
];

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function readList(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}

function writeList(key, list) {
  try { localStorage.setItem(key, JSON.stringify([...new Set(list)])); } catch { /* storage blocked */ }
}

// The member's following list on this site (this device). Pre-filled
// with Shane's accounts on sign-in; each entry links out to the app.
export function getFollowing() {
  return readList(FOLLOW_KEY);
}

export function markExternalFollowed() {
  writeList(FOLLOW_KEY, [...readList(FOLLOW_KEY), ...FOLLOW_ACCOUNTS.map((a) => a.id)]);
  return getFollowing();
}

function isDoneFor(userId) {
  return readList(DONE_KEY).includes(userId);
}

function markDoneFor(userId) {
  writeList(DONE_KEY, [...readList(DONE_KEY), userId]);
}

async function fetchWithTimeout(url, ms = 4000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal, credentials: 'same-origin' });
  } finally {
    clearTimeout(timer);
  }
}

// Owner's public profile username, for the friend request. Guest-safe:
// /api/owner-public only returns public profile fields (see netlify/functions/owner-public.mts).
async function fetchOwnerUsername() {
  try {
    const res = await fetchWithTimeout('/api/owner-public');
    if (!res.ok) return '';
    const data = await res.json().catch(() => ({}));
    return typeof data?.owner?.username === 'string' ? data.owner.username : '';
  } catch { return ''; }
}

// The one real server-side step: friend-request Shane's profile.
// Returns true when the request is sent, already outgoing, or already
// friends. Returns false (retry next sign-in) on network/DB failure.
async function requestOwnerFriend(api, username) {
  if (!username) return false;
  try {
    const data = await api('/api/friends', { method: 'POST', body: { username, action: 'request' } });
    return ['friends', 'outgoing', 'pending'].includes(data?.status) || data?.ok === true;
  } catch (error) {
    // 400/404 = no such profile (do not spin retrying); 5xx/network =
    // the database may be down, so leave it for the next sign-in.
    if (error && (error.status === 400 || error.status === 404)) return true;
    return false;
  }
}

// Run the whole auto-follow once per member. Never throws; never
// blocks sign-in (callers race it against a timeout as well).
export async function runAutoFollow({ source = 'signin' } = {}) {
  try {
    const { api, currentUser } = await import('./auth.js');
    const user = await currentUser();
    if (!user?.id) return { ok: false, reason: 'guest', source };
    markExternalFollowed();
    if (isDoneFor(user.id)) return { ok: true, already: true, source };
    const username = await fetchOwnerUsername();
    const sent = await requestOwnerFriend(api, username);
    if (sent) markDoneFor(user.id);
    return { ok: sent, source, username: username || undefined };
  } catch {
    return { ok: false, reason: 'error', source };
  }
}

// Render the following list into any [data-autofollow] container.
// Used on onboarding.html; any page can add the container + this script.
export function renderFollowing(container) {
  if (!container || container.dataset.autofollowRendered) return;
  container.dataset.autofollowRendered = '1';
  const followed = new Set(getFollowing());
  container.innerHTML = `
    <h3>You're following the family</h3>
    <p class="muted" style="font-size:.9rem">You now follow Shane and Pleading Sanity everywhere that matters. The links below open each app — tap <strong>Follow</strong> there to make it count, because no website can press Follow inside TikTok, Facebook or YouTube for you.</p>
    <ul class="ps-following-list" style="list-style:none;margin:0;padding:0;display:grid;gap:.5rem">
      ${FOLLOW_ACCOUNTS.map((a) => `
      <li style="display:flex;align-items:center;gap:.6rem;justify-content:space-between">
        <span><strong>${esc(a.network)}</strong> · ${esc(a.handle)} <span class="muted">— ${esc(a.label)}</span></span>
        <span style="display:flex;gap:.5rem;align-items:center">
          <span class="ps-follow-state">${followed.has(a.id) ? 'Following ✓' : 'Follow →'}</span>
          <a class="sbtn ghost" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Open</a>
        </span>
      </li>`).join('')}
    </ul>
    <p class="muted" id="ps-autofollow-status" style="font-size:.9rem" aria-live="polite">Sending Shane a friend request on Pleading Sanity…</p>`;
  // Update the friend-request line once we know the member's state.
  (async () => {
    const status = container.querySelector('#ps-autofollow-status');
    if (!status) return;
    try {
      const { currentUser } = await import('./auth.js');
      const user = await currentUser();
      if (!user?.id) {
        status.textContent = 'Sign in and we will send Shane a friend request on Pleading Sanity for you.';
      } else if (isDoneFor(user.id)) {
        status.textContent = 'Friend request sent to Shane on Pleading Sanity ✓ — he accepts new family himself.';
      } else {
        const result = await runAutoFollow({ source: 'render' });
        status.textContent = result.ok
          ? 'Friend request sent to Shane on Pleading Sanity ✓ — he accepts new family himself.'
          : 'We could not reach the community just now — your friend request to Shane will be sent next time you sign in.';
      }
    } catch {
      status.textContent = 'Your friend request to Shane will be sent next time you sign in.';
    }
  })();
}

// Auto-mount on any page that includes this module + a container.
if (typeof document !== 'undefined') {
  for (const el of document.querySelectorAll('[data-autofollow]')) renderFollowing(el);
}
