# Branch / clone / PR audit — 24 Dec 2026

Main 8f54ba3 re-verified live before push. PR #523 is the master roll-up
(#520 + #521 + #522 + Start Here podcast + SEO + this audit roll-in).
48 remote branches and 80 local ps-* clones/staging dirs checked.
Nothing deleted. Old PRs left open until #523 merged + live-verified.

## Rolled in now
- Calmer View fix from evolve/full-consolidation-20261215 (67c7af9):
  js/orbital-calmer.js now toggles body.ps-calm as well as html.calm-view.
- docs/AMD-FREE-EVOLVING.md: AMD + free background evolving rules.

## Already in main / #523 (ahead only by ancestry)
#520 gist, #521 clean master, #522 official videos/games, vision,
visual system, handoff index, apparel, Arron providers, tap targets,
privacy tracker removal, games levels/themes, Cloudflare worker previews
(#504), full-final-master substance (#506).

## Do NOT merge wholesale (would regress or reintroduce scrubbed lines)
- feat/full-final-master-20261212: DAB plan contains private lines
  scrubbed in main; substance already in.
- game-levels-characters-908c-rebased2: 95% in; remainder stale
  homepage/sitemap/themes. Check settings profile-form loss separately.
- ai/cloudflare-ai-gateway-20261211, fix/arron-cheap-grok code,
  fix/branch2-seo-fill-20261201, train/merge-20261124: superseded.

## Unique docs/content still on branches (Shane pick, low risk)
evolve/full-consolidation 13-doc pack; power-for-our-people polished;
daily-guardian 2026-11-17; PERSONAL-AI-SITE-BENCHMARK;
AI-CREDITS-FUND; muse-forge reliability test; staging DB migrations
(obsolete, explicit DB decision only). Anthropic workspace-header
support (grok/arron-anthropic-workspace-20261115) is a small unique
feature to adapt if the Claude hop needs a scoped workspace.

## Local clones
No unique 23-24 Dec work outside the remote. ps-pr523-intro index is a
snapshot artefact (emptied index) — never push from it as-is.
Dec 21 staged/stashed 5-file set and ps-audit-20261222 commits are
superseded/rolled-in substance; keep clones until #523 live.

## Merge gates still open
Draft, zero approvals (main protection: PR + 1 approval), CI red from
GitHub billing lock plus a Netlify deploy-preview failure to inspect,
Claude gate for games change not evidenced. Merge is not live:
confirm Netlify deploy + live homepage/crisis after merge, then close
#520-#522, and #506/#504 as superseded.
