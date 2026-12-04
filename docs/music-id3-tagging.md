# P.S AI tracks — ID3 v2.4 tagging procedure

Status: **PROCEDURE ONLY — do not run this yet.** The 8 committed MP3s in
`/assets/audio/ps-ai/` are still untagged (verified 26 Nov 2026: ffprobe shows
only an encoder tag, `Lavf61.7.103`, zero ID3 tags). Tagging now would be
premature — see §0.

## §0 — Why this is not run yet (gates)

Do not tag until **all** of these are true:

1. **Cover art exists at 3000×3000.** The crying-brain logo is 512×512
   (`assets/images/brand/crying-brain-logo-clear-512.webp`). 512 px cannot be
   stretched to 3000 px — the cover must be rebuilt/redrawn at 3000×3000
   first (see the music plan §1.1E). Tagging without the cover means
   re-tagging everything later.
2. **EP title decided** (Shane's Q5) — it goes in the Album field of all
   8 tracks.
3. **Composer decided per track** (Shane's Q2: who wrote the words/melody —
   Shane, the AI, or both).
4. **Release year decided** (Shane's Q7) — one year, same on all 8 tracks.
5. **AI tool + tier confirmed in writing** (Shane's Q1) — this does not go
   in the tags, but if the tool was a free tier with no commercial licence,
   the tracks must not be distributed at all, tagged or not.

Until then, the files stay exactly as they are. The current MP3s are the
listening/demo copies; when the finished masters exist, tag the masters,
not these demos, and keep the demos archived (Evolution, Not Erasure —
archive, never delete).

## §1 — What gets tagged (all 8, identically structured)

Cadence order = tag order. Durations are ffprobe-measured (26 Nov 2026).

| # | File | Title (exact) | Genre | Length |
|---|---|---|---|---|
| 1 | `breaking-free-ai-guide-vocal-demo.mp3` | Breaking Free (AI guide vocal demo) | 90s Clubland | 2:30 |
| 2 | `breaking-free-instrumental.mp3` | Breaking Free (instrumental) | 90s Clubland | 2:30 |
| 3 | `ps-ai-03-still-standing.mp3` | Still Standing | UK garage | 1:50 |
| 4 | `ps-ai-01-yess-i-am-him.mp3` | Yess, I Am Him | Grime | 2:00 |
| 5 | `ps-ai-02-lights-go-down.mp3` | Lights Go Down (Her Version) | Deep house | 2:00 |
| 6 | `ps-ai-05-feel-the-rush.mp3` | Feel the Rush | Hip-hop house | 1:50 |
| 7 | `ps-ai-04-keep-it-moving.mp3` | Keep It Moving | Tech house | 1:50 |
| 8 | `ps-ai-06-nah-its-me.mp3` | Nah, It's Me | UK garage / grime | 1:45 |

Fields (ID3 **v2.4** — v2.4, not v2.3, so the files stay consistent):

| Frame | Value |
|---|---|
| Title (TIT2) | Exact title from the table above |
| Artist (TPE1) | `Pleading Socially` (one spelling, everywhere) |
| Album (TALB) | [TO FILL — EP title, Q5] |
| Year (TDRC) | [TO FILL — release year, Q7] |
| Genre (TCON) | Genre from the table above |
| Track (TRCK) | `N/8` in cadence order (1–8) |
| Composer (TCOM) | [TO FILL — per track, Q2] |
| Comment (COMM) | `AI-generated` |
| Cover (APIC) | Embedded 3000×3000 JPG (see §0.1) |
| ISRC (TSRC) | Leave out — do not invent. Only fill in once the distributor issues ISRCs. |

Filenames stay exactly as they are — `data/ps-playlists.json` references
them. Only the tags (and, separately, the audio master) change.

## §2 — Procedure (run once §0 is green)

### Step 1 — Back up the untagged files
```sh
mkdir -p ~/workspace/ps-ai-untagged-archive   # outside the repo
cp assets/audio/ps-ai/*.mp3 ~/workspace/ps-ai-untagged-archive/
```
Never tag the only copy. The archive copy is the "before" evidence.

### Step 2 — Prepare the cover
- One 3000×3000 JPG, RGB, per single (same template, different track
  title / colour accent) + one EP cover. Artist name "Pleading Socially"
  + track title legible at 55 px. No tiny text, no chart claims.
- Save as `cover-<track-id>.jpg` next to the script, e.g.
  `cover-breaking-free-ai-guide.jpg`. Keep the source art + dated
  approval record with it.

### Step 3 — Write the tags (one track, verify, then the rest)
Use `eyeD3` (or `kid3-cli`); `ffmpeg` alone cannot write a v2.4
comment + cover cleanly in one pass, so prefer eyeD3:

```sh
# Example — track 1. Repeat per track with its own values from §1.
eyeD3 --to-v2.4 \
  --title "Breaking Free (AI guide vocal demo)" \
  --artist "Pleading Socially" \
  --album "<EP TITLE>" \
  --recording-date "<YEAR>" \
  --genre "90s Clubland" \
  --track 1 --track-total 8 \
  --composer "<COMPOSER>" \
  --comment "AI-generated" \
  --add-image cover-breaking-free-ai-guide.jpg:FRONT_COVER \
  assets/audio/ps-ai/breaking-free-ai-guide-vocal-demo.mp3
```

If eyeD3 is not installed: `pip install eyeD3` (or `brew install eye-d3`).
Do **not** use a tagging app that writes v2.3 by default without checking
— verify the version after writing (§4).

### Step 4 — Verify by re-reading (do not trust the tagging app)
```sh
# All 8, after tagging:
for f in assets/audio/ps-ai/*.mp3; do
  echo "== $f"
  ffprobe -v error -show_entries format_tags -of default=noprint_wrappers=1 "$f"
  eyeD3 "$f" | grep -E "ID3 v2.4|title|artist|album|genre|track|composer|comment|FRONT_COVER"
done
```
Pass criteria, per file: `ID3 v2.4` present; title/artist/album/year/
genre/track/composer/comment exactly as §1; one FRONT_COVER image
3000×3000; audio untouched (duration + bitrate unchanged — tagging
must not re-encode: durations stay 150/150/110/120/120/110/110/105 s,
bitrate stays 160 kbps CBR until the real master replaces the file).

### Step 5 — Record it
- Append the date, tool + version, and the §4 output to the release
  notes (one line per track: title, track N/8, cover file, verified).
- Commit the tagged files + this doc update in one branch, one PR.
- The site player (`/music/`) needs no change: it plays the same
  filenames, and `data/ps-playlists.json` already carries the titles.

## §3 — What NOT to do
- Do not tag before the cover exists (re-tagging 8 files twice).
- Do not invent the EP title, composer, year, or an ISRC — every
  [TO FILL] above blocks its field until Shane answers it.
- Do not upscale the 512 px logo to 3000 px and ship it.
- Do not rename files, do not change the audio in this step (mastering
  is a separate step, on a WAV master — the 160 kbps MP3 is a listening
  copy, not a delivery master).
- Do not present the tracks as rights-cleared in any distributor form,
  funding bid, or press copy until the AI tool's commercial licence is
  confirmed in writing (Q1–Q2).

## §4 — Current state (26 Nov 2026, ffprobe)
All 8 MP3s: 160 kbps CBR, 44.1 kHz stereo, encoder `Lavf61.7.103`,
**zero ID3 tags**. Durations: 150/150/120/120/110/110/110/105 s.
`music/tracks.json` is empty by design ("No owner songs are stored in
the repository"); the 8 tracks are served from `data/ps-playlists.json`
(P.S AI Playlist, approved=true) and prerendered into `music/index.html`
by `scripts/prerender-music.mjs`.
