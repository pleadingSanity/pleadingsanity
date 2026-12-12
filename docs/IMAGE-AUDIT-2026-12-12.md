# Image audit — 12 December 2026

## Scope and confidence

This is a repository inventory and static-reference audit, not a completed visual/browser audit. The production-candidate classification excludes `.preview/`, `maker/`, and `archive/`; it is an estimate, not proof that every remaining file is served publicly.

## Inventory

- 692 image files in the repository tree.
- 642 production-candidate image files under the directory exclusions above.
- Approximately 42.7 MB combined candidate image size.
- Eight duplicate-content groups identified by identical Git blob content.
- Four candidate images exceed 300 KB.

Large candidates to inspect before changing:
- `images/solar11.jpg` — 419 KB.
- `images/3d-prints/tictactoe-travel-game.jpg` — 341 KB.
- `images/radio/cover-bass.jpg` — 333 KB.
- `assets/images/optimized/auto/assets__theme__sky-1600.webp` — 324 KB.

Duplicate-content groups include repeated logo/brand art, login/reset hero art, signup/onboarding hero art, and merchandise/mask-mode art. Identical bytes do not prove interchangeable usage. No duplicate image files have been deleted or renamed.

## Safe change made in this branch

`images/heroes/manifest.json` contained two `crisis.html` keys. JSON parsers silently keep the later value, so the effective mapping was `/images/heroes/safety-hero.webp`. The earlier duplicate mapping to `crisis-hero.webp` was removed while preserving the effective mapping. Both image files remain untouched. The edited manifest parses as valid JSON.

## Existing optimisation infrastructure

- `tools/webp-manifest.json` already defines a WebP conversion list.
- `tools/optimizer.mjs` documents a zero-deletion workflow: originals remain as fallbacks and derivatives are written separately.
- Existing optimized WebP/AVIF assets and hero metadata are present.
- This branch does not run the binary converter or replace image references. The GitHub repository connector cannot provide the binary assets to compare visual fidelity or run a local image pipeline.

## Remaining work before calling image optimisation complete

1. Run a full reference graph across HTML, CSS, JavaScript, JSON manifests, Markdown, and generated/runtime paths. Classify missing, referenced, unreferenced, and dynamically constructed paths separately.
2. Check dimensions, format, alpha/transparency, EXIF orientation, and byte size for every candidate asset.
3. Generate WebP/AVIF derivatives into new paths only; keep every original. Compare decoded dimensions and visual quality, and record byte savings.
4. Add responsive `srcset`/`sizes` only where layout breakpoints are known. Add intrinsic width/height, lazy-load below-the-fold images, and keep the actual LCP/hero image eager with an appropriate preload/fetch priority.
5. Review alt text for informative images; keep decorative images empty-alt and ensure no image-only control is unnamed.
6. Check hero preload/CSS duplication so the same large hero is not fetched twice.
7. Test representative pages at mobile and desktop sizes, with reduced motion and slow network; verify console/network errors and layout shift.
8. Run repository tests, static audits, and a production-like preview. Do not merge or deploy until visual and functional checks pass.

## Safety boundary

No image files were deleted, renamed, recompressed, or overwritten. No routes, user data, credentials, DNS, production configuration, or deployment settings were changed. This pull request is deliberately limited to a deterministic manifest correction and this audit record.
