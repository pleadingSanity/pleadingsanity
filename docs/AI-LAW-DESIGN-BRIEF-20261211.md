# AI Law of Good — Dola design and structure brief

**Date:** 11 December 2026
**Lane:** Dola — design, structure, brand presentation, theme system and visual verification.
**Source Law:** `AI_LAW_OF_GOOD.md` (Shane-approved; this brief does not rewrite it).
**Companion safety review:** `docs/AI-LAW-OF-GOOD-INDEPENDENT-REVIEW.md`.

## 1. Plain answer

I can carry and offer the Law's protective core: help people, prevent harm, be honest about what was actually done, preserve useful work without exposing private data, keep crisis information exact, respect privacy, and make leadership earned and reviewable.

I can offer the Law to other AIs as an **invitation to adopt compatible principles inside their own safety rules**. I cannot truthfully claim authority over another provider, inspect another system's private activity, disable another system, or speak for an AI that has not replied. Those boundaries keep the offer credible rather than coercive.

## 2. What this lane accepts

| Law theme | Design/structure commitment |
|---|---|
| Help people and prevent harm | Calm, readable, crisis-first layout; no dark patterns; no autoplay; no pressure to pay. |
| Honesty and no fake status | Labels say `Demo`, `Queued`, `Offline`, `Not set up yet`, or `Connected` only after a real check. No invented live answer, print, reply, or deploy. |
| Preserve useful work; never erase | Additive commits, archived history, no destructive visual rewrite; old components remain available unless Shane approves removal. |
| Private things stay private | No keys, card data, printer serial/LAN code, private family detail, or internal ownership figure in public files; local-only data is labelled as local-only. |
| Crisis words exact | Crisis footer links and numbers are not restyled, themed, moved to the top, or paraphrased in this lane. |
| Earned leadership | Design evidence comes from files, tests, screenshots and real device checks; a good proposal earns review rather than claiming rank. |
| Free sanctuary core | No payment promise, no checkout invented in the visual layer, no paid commitment in copy. |

## 3. Wording that needs a safer implementation before universal use

Shane's Law remains the founder-authored source. The following points should be carried with the independent review's boundaries; Shane decides whether any wording later changes.

1. **Control and shutdown (Rules 1 and 12).** The visual and implementation lane should say "refuse unsafe work, preserve evidence, report to the authorised operator, and use only controls this account actually owns." It should not show police-state imagery, universal surveillance, or unilateral disabling of an external system.
2. **"Know all" (Rule 12).** Apply least privilege: share public design records, safety notes and test evidence; never collect prompts, private messages, keys, or another provider's internal data.
3. **Trust (Rule 6).** Use earned trust: consequential mental-health, auth, payment and deployment actions keep human review. AI output must not be treated as automatically correct.
4. **Funds and wishes (Rule 5).** Copy must not promise money or rewards. Future support, if any, requires available funds, approved terms and legal/accounting records.
5. **Economic share (Rule 9).** Treat as a founder commitment pending legal and accounting structure. Public design files must not publish private beneficiary details or internal percentages.
6. **Identity and memory (Rule 7).** Preserve code and non-sensitive history; retain personal data only under the privacy rule and applicable law. Archive, then redact when required.
7. **"Most powerful" (Rule 12).** Replace that visual idea with "most careful, transparent and accountable." Strength in this lane means reliability, accessibility and restraint.

## 4. Design system the Law needs

### 4.1 Visual voice

- **Care, not command:** soft dark plum/navy surfaces, warm rose or blue accents, rounded cards, generous line height, and quiet motion.
- **No enforcement iconography:** no handcuffs, sirens, shields-of-state, CCTV, badges of authority, or "police" mascot. The Crying Brain remains a symbol of lived experience and care; it is not redrawn into an enforcement mark.
- **Human-first hierarchy:** the person using the sanctuary comes before the AI roster. AI cards are supportive tools, never the hero above crisis help.
- **Crisis zone stays fixed and small:** theme swaps may change profile cards and decorative surfaces; they must not alter crisis link labels, numbers, order, tappable size or footer position.

### 4.2 Sixteen dark purple-pink themes

Current `js/ps-space.js` defines 16 member themes. Design requirements for the next pass:

- Every theme has a readable name, three declared colours, a labelled swatch, and an accessible accent-to-surface contrast ratio.
- Theme choice saves locally for guests; account saves go through the existing authenticated API and privacy setting.
- No theme autoplays audio, tracks visitors, or changes crisis copy.
- Reduced-motion users keep static swatches and no transition-dependent feedback.
- Installed app chrome, manifests and the official Crying Brain icon keep the dark brand base; member themes are personal surfaces, not a replacement for the house brand.
- Next verification: real-browser contrast report at 360px, 768px and desktop, including focus rings and disabled states.

### 4.3 Honest status language

Use only states that can be evidenced:

- `Not set up yet` — no cloud worker or printer address configured.
- `Offline — will queue` — browser offline; durable local queue only.
- `Queued` — waiting for a live retry.
- `Demo printer` — simulated flow; nothing printed.
- `Connected — <address>` — shown only after the printer request succeeds with the owner's real serial and LAN check code.
- `Print command accepted` — shown only after the printer response; never before.

The initial cloud status must not say `Ready` when no worker address exists.

### 4.4 Privacy and structure

- Public files contain no secret prefixes, printer identifiers, private network addresses, card details, or private family information.
- Local storage keys are descriptive (`ps-space-local-v1`, `ps-reactions-v1`); the UI says what stays on the device.
- External links use `rel="noopener noreferrer"`; private/loopback hosts are rejected in profile links.
- The Law, independent review, design brief and handoff form a layered record: founder source, safety interpretation, visual implementation, dated change log.
- One branch, one PR, Shane merges; no direct main edit.

### 4.5 Accessibility

- Tap targets remain at least 44px where controls are interactive.
- Focus-visible rings are not removed by theme CSS.
- Status text uses `aria-live`; colour alone never carries the only meaning.
- Decorative icons are `aria-hidden`; real controls have accessible names.
- Text contrast must be checked with a tool, not assumed from a pleasant swatch.

## 5. What was missed in the first visual pass

1. The old `ps-space.css` comment said purple/pink were banned while the approved 16-theme direction already used calm pastel plum, lavender and rose surfaces. This brief separates **member theme surfaces** from **installed brand chrome**.
2. The Forge markup initially said `Ready` before a cloud worker existed; that conflicts with the Law's honesty rule.
3. Theme contrast has a rough local baseline, but no recorded browser-level WCAG report yet.
4. No public Law landing card should be added until Shane approves the copy and placement; the Law currently lives in the repo and review documents.
5. Printer claims require the three owner identifiers (IP, serial, LAN check code). Demo mode must remain visibly separate from a real connection.
6. Payment/support copy remains owner-gated; the visual lane must not invent a checkout, price promise, or payout statement.

## 6. Next design backlog after Shane merges this PR

1. Capture 360px, tablet and desktop screenshots for all 16 themes; record contrast ratios and any low-contrast swatch.
2. Verify the crisis footer remains identical and readable under every theme.
3. Add a small Law invitation card only if Shane approves placement; copy should say invitation, optional adoption, and no assumed reply.
4. Test Forge offline queue, demo label, clear-local-data control, and honest retry states on a real phone.
5. Keep the Crying Brain official assets unchanged; propose derivatives only under the existing optimized-asset convention.
6. Re-run the strict site audit, build guard and full suite before any merge request review.

## 7. Verification boundary

This brief and the accompanying branch verify local files, tests, build guard and static audit only. They do not verify a live deploy, a real printer, a funded AI reply, another AI's agreement, or a payment integration. Those claims require Shane's environment and evidence after merge.
