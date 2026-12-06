// settings.html — page script (kept out of the HTML so the strict Content-Security-Policy allows it)
import { updateUser, logout } from '/js/vendor/netlify-identity.js';
import { api, clearMe, esc, requireMember, signOut, toast } from '/js/auth.js';
import { AVATARS, INTERESTS, MOODS, personHTML } from '/js/social.js';

const me = await requireMember({ allowUnonboarded: true });
document.getElementById('email').textContent = me.user.email;


// --- Profile: display name / avatar / bio / pronouns / mood / interests ---
// (Added Dec 2026: settings had no way to edit these; /api/me PUT already
// supports them all. Username is sent unchanged so the save cannot fail
// on the username check when a profile already exists.)
const profileForm = document.getElementById('profile-form');
const profileMsg = document.getElementById('profile-msg');
const avatarPicker = document.getElementById('avatar-picker');
const avatarValue = document.getElementById('avatar-value');
const moodSelect = document.getElementById('mood-select');
const interestsPicker = document.getElementById('interests-picker');
const myProfile = me.profile || {};
if (profileForm) {
  if (!myProfile.username) {
    profileForm.querySelectorAll('input, select, textarea, button').forEach((el) => { el.disabled = true; });
    if (profileMsg) profileMsg.innerHTML = 'Set up your profile first — <a href="/profile.html">open your profile</a> — then come back here to edit it.';
  } else {
    profileForm.elements.displayName.value = myProfile.displayName || '';
    profileForm.elements.pronouns.value = myProfile.pronouns || '';
    profileForm.elements.bio.value = myProfile.bio || '';
    avatarValue.value = myProfile.avatar || '';
    // Avatar mark: the same emoji set as Edit profile, plus "Aa" for initials.
    // A photo avatar (photo:...) is kept as-is unless an emoji is picked.
    const currentAvatar = myProfile.avatar || '';
    const isPhoto = currentAvatar.startsWith('photo:');
    avatarPicker.innerHTML = AVATARS.map((a) => `<button type="button" data-avatar="${esc(a)}" aria-pressed="${currentAvatar === a}" aria-label="Avatar ${esc(a)}">${esc(a)}</button>`).join('') +
      `<button type="button" data-avatar="" aria-pressed="${!isPhoto && currentAvatar && !AVATARS.includes(currentAvatar)}" aria-label="Use my initials" style="font-size:1rem">Aa</button>`;
    if (isPhoto) {
      const note = document.getElementById('avatar-note');
      if (note) note.textContent = 'You have a photo avatar — pick an emoji below to replace it, or change the photo in Edit profile.';
    }
    avatarPicker.addEventListener('click', (e) => {
      const b = e.target.closest('[data-avatar]');
      if (!b) return;
      avatarPicker.querySelectorAll('[data-avatar]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      avatarValue.value = b.dataset.avatar;
    });
    // Mood: the four house moods.
    moodSelect.innerHTML = Object.entries(MOODS).map(([v, m]) => `<option value="${esc(v)}"${(myProfile.mood || 'rising') === v ? ' selected' : ''}>${esc(m.icon)} ${esc(m.label)}</option>`).join('');
    // Interests: tick any that fit.
    const mine = Array.isArray(myProfile.interests) ? myProfile.interests : [];
    interestsPicker.innerHTML = INTERESTS.map((t) => `<label class="check" style="display:inline-flex"><input type="checkbox" name="interests" value="${esc(t)}"${mine.includes(t) ? ' checked' : ''} /> <span>${esc(t)}</span></label>`).join('');
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = profileForm.elements.displayName.value.trim();
      if (!name) return toast('Please choose a display name.');
      const button = profileForm.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const interests = [...profileForm.querySelectorAll('input[name="interests"]:checked')].map((c) => c.value);
        await api('/api/me', { method: 'PUT', body: {
          username: myProfile.username,
          displayName: name.slice(0, 40),
          avatar: avatarValue.value || name,
          pronouns: profileForm.elements.pronouns.value.trim().slice(0, 30),
          bio: profileForm.elements.bio.value.trim().slice(0, 300),
          mood: moodSelect.value,
          interests,
        } });
        clearMe();
        toast('Profile saved ');
        if (profileMsg) profileMsg.textContent = 'Saved.';
      } catch (error) { toast(error.message); }
      button.disabled = false;
    });
  }
}

const toggle = document.getElementById('private-toggle');
toggle.checked = Boolean(me.profile?.isPrivate);
toggle.disabled = !me.profile;
toggle.addEventListener('change', async () => {
 try {
 await api('/api/me', { method: 'PUT', body: { isPrivate: toggle.checked } });
 clearMe();
 toast(toggle.checked ? 'Your profile is now friends-only ' : 'Your profile is now public ');
 } catch (error) {
 toggle.checked = !toggle.checked;
 toast(error.message);
 }
});

const pwForm = document.getElementById('pw-form');
pwForm.addEventListener('submit', async (e) => {
 e.preventDefault();
 const pw = pwForm.elements.password.value;
 if (pw.length < 8) return toast('Your password needs at least 8 characters.');
 try {
 await updateUser({ password: pw });
 pwForm.reset();
 toast('Password changed ');
 } catch (error) { toast(error.message); }
});

const blocked = document.getElementById('blocked');
async function loadBlocks() {
 try {
 const { blocked: people } = await api('/api/blocks');
 blocked.innerHTML = people.length
 ? `<div class="people">${people.map((p) => personHTML(p, '<button type="button" class="sbtn small ghost" data-unblock>Unblock</button>')).join('')}</div>`
 : '<p class="muted">You haven\'t blocked anyone.</p>';
 } catch (error) {
 blocked.innerHTML = `<p class="notice err">${esc(error.message)}</p>`;
 }
}
blocked.addEventListener('click', async (e) => {
 const b = e.target.closest('[data-unblock]');
 if (!b) return;
 const username = b.closest('[data-username]').dataset.username;
 try {
 await api('/api/blocks', { method: 'POST', body: { username, block: false } });
 toast('Unblocked.');
 loadBlocks();
 } catch (error) { toast(error.message); }
});
loadBlocks();

document.getElementById('signout').addEventListener('click', signOut);

const delForm = document.getElementById('del-form');
delForm.addEventListener('submit', async (e) => {
 e.preventDefault();
 if (delForm.elements.confirm.value.trim().toUpperCase() !== 'DELETE') return toast('Type DELETE to confirm.');
 if (!confirm('Last check — permanently delete your account and everything in it?')) return;
 const button = delForm.querySelector('button');
 button.disabled = true;
 button.setAttribute('aria-busy', 'true');
 try {
 await api('/api/me', { method: 'DELETE' });
 try { await logout(); } catch { /* account is already gone */ }
 clearMe();
 try { localStorage.clear(); sessionStorage.clear(); } catch { /* storage blocked */ }
 // Drop the gotrue session cookies too, so a failed server logout can't rehydrate the deleted account.
 document.cookie = 'nf_jwt=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 GMT';
 document.cookie = 'nf_refresh=; path=/; secure; samesite=lax; expires=Thu, 01 Jan 1970 00:00:00 GMT';
 location.replace('/login.html?deleted=1');
 } catch (error) {
 toast(error.message);
 button.disabled = false;
 button.removeAttribute('aria-busy');
 }
});
