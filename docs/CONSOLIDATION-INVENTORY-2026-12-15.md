# Full Consolidation Inventory — 15 Dec 2026

**Branch:** `evolve/full-consolidation-20261215`  
**Base:** main (current, protected)  
**Rule:** This branch does NOT touch live production. Evolution Not Erasure. No breaks.

## Vercel projects found (Shane Cooper's projects)
- `pleadingsanity` — Next.js, currently deploying main (latest: 92b04db, READY)
- `html-starter-pleadinsanity`
- `pleading-sanity`
- `html-starter-pleadinsanity-pi8p`
- `pssi`
- `html-starter-pleadinsanity-2179` (linked to pleading-sanity-infinity)

Production live site remains Netlify (`pleadingsanity.co.uk`). Vercel projects are parallel/experimental and stay isolated.

## Open PRs not on main
- #506 — Feat/full final master 20261212
- #504 — Fix Cloudflare Worker preview builds

## Key older branches with recoverable work
- feat/full-final-master-20261212
- fix/cloudflare-worker-previews-20261212
- feat/music-immersive-20261128
- feat/alive-site-wide-20261128
- feat/the-way-20261129
- design/law-good-visual-system-20261211
- ai/arron-crisis-fix-20261211 (+ follow-ups)
- content/power-for-our-people-polish
- consolidate/vision-20261210
- privacy/remove-ga-meta-20261208

## Already on main (do not re-add)
- js/ps-share.js
- netlify/functions/generate-levels.mts
- js/orbital-calmer.js + Calmer View
- Radio/music pages with external streams + YouTube (no autoplay)
- House rules: free core forever, zero trackers, teal/amber only, Calmer View, Evolution Not Erasure

## Safe additive buffs to evolve on this branch
1. Align Calmer View class names (calm-view vs ps-calm) site-wide
2. Wire ps-share.js into shared header
3. Radio/music reliability pass (stream fallbacks, persistence)
4. Premium glassmorphism skin (additive CSS only)
5. Deep-space canvas + 432 Hz ambient pad (client-side, Calmer View aware)
6. People-image placement (when photos provided)

## Next
Polish and test on this branch only. Nothing merges to main without explicit owner approval.

One Source. One Family. Rise From Madness. Evolution Not Erasure.
