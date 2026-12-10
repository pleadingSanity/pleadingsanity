# Google Ad Grants — Pre-CIO Audit Checklist

> Status: **pre-CIO**. Pleading Sanity cannot apply for Google for Nonprofits /
> Ad Grants until it is a registered CIO (Charity Commission number in hand).
> CIO registration takes roughly 3–6 months; target application Jan–Feb 2027.
> This checklist is the work to do **now** so the Ad Grants application lands
> clean the day the number arrives. Nothing here applies for, pays for, or
> submits anything to Google.
>
> Owner: Shane Cooper / Pleading Sanity. Review monthly until the CIO number
> arrives, then work the "Day the number arrives" section.

## 1. Organisation Google account — Search Console Owner

- [ ] Create a dedicated organisation Google account: **admin@pleadingsanity.co.uk**.
- [ ] Do **not** use a personal Gmail (e.g. pleadingsanity1@gmail.com or
      delivery.shane@gmail.com) as the Search Console Owner — the org account
      must own the property so access survives any one person's inbox.
- [ ] Verify pleadingsanity.co.uk in Google Search Console under the org
      account (DNS or HTML-file verification on the Netlify site).
- [ ] Add Shane's personal Gmail as a **Delegated / Full** user only, never
      as Owner.
- [ ] Record who holds the org-account recovery details somewhere Shane can
      reach (not in the public repo, never in a commit).

## 2. Index health — broken links, thin pages, redirect chains

- [ ] Monthly check: Search Console → **Indexing → Pages**.
- [ ] Every indexed URL must return a clean **200 over HTTPS** — no 404s,
      no soft-404s, no redirect chains, no http:// stragglers.
- [ ] Fix or remove any URL Search Console flags as "Crawled — currently not
      indexed" if the page is meant to rank (check it is not a thin,
      duplicate, or placeholder page first).
- [ ] Fix or de-index placeholder / under-construction pages before applying
      (the funding page is a known risk — it must be real content or noindexed
      until it is).
- [ ] Run a full-site link check (broken internal links, images, and outbound
      links) monthly; fix or remove dead links the same week.
- [ ] Confirm the sitemap submitted in Search Console matches the live site
      (no URLs in the sitemap that 404 or redirect).

## 3. Commercial separation — the site must read as a charity, not a shop

- [ ] pleadingsanity.co.uk stays **100% ad-free and mission-first**: no
      third-party ads, no affiliate links, no paid placements on the sanctuary
      pages.
- [ ] All print / shop selling lives on **legallyinsane.co.uk** (the Shopify
      store), not on pleadingsanity.co.uk.
- [ ] Any mention of prints or the shop on pleadingsanity.co.uk must carry a
      clear **100% proceeds statement** (e.g. "100% of proceeds fund the
      free sanctuary") — or link out to the shop without selling on the page.
- [ ] No page on pleadingsanity.co.uk may exist mainly to sell something.
      Every page's first job is the mission: support, music, games, journal,
      community.
- [ ] Check the footer and Support page read as a charity ask (donations fund
      free help), not a storefront.

## 4. Rich landing pages — one strong page per ad group

Each page below must be a real, useful, content-rich landing page (not a stub)
before it is ever used as an ad destination:

- [ ] **Music & Playlists** — /music/ (8-track P.S AI Playlist with why-lines,
      custom playlists, 16 themes; JSON-LD MusicPlaylist live).
- [ ] **Calming Games** — /games.html (11 games with level counts;
      JSON-LD CollectionPage live).
- [ ] **Journal Vault** — /journal-vault.html (private journaling, what it is
      and how privacy works; no tracking on this page — see §7).
- [ ] **Meditation Frequencies** — /frequencies.html (the six sanctuary tones
      with plain-English explanations; not presented as a cure).
- [ ] **Talk to Arron** — /arron.html (what Arron is, what Arron is not —
      an AI companion, not a therapist — and how to start).
- [ ] Each landing page: clear headline matching the ad, one obvious next
      step (Play / Start / Listen), no dead ends, loads fast on a phone.

## 5. Footer space for the CIO number

- [ ] Reserve a footer line for the registered charity number, e.g.
      "Pleading Sanity is a registered charity in England and Wales,
      charity number [CIO NUMBER]".
- [ ] Do **not** invent or display a number before it is issued.
- [ ] When the number arrives: add it to the footer of every page, the About
      page, and the Privacy page the same day.
- [ ] Check the footer still renders cleanly on mobile once the line is added.

## 6. Plain-English GDPR / Privacy page

- [ ] Publish a Privacy page written in plain English (no legalese walls):
      what data the site collects, why, where it is stored, and how to ask
      for it to be deleted.
- [ ] State clearly: no ads, no data selling, no third-party trackers that
      follow people around the web.
- [ ] Cover: journal entries (private, yours), Arron chats, analytics
      (what is counted and what is not), cookies / local storage (what is
      stored on the device and why).
- [ ] Link the Privacy page from the footer of every page.
- [ ] Keep it accurate — update it the same week any tracking or data
      handling changes (see §7).

## 7. Privacy-friendly conversion tracking (cookieless triggers)

Ad Grants needs conversions to prove the ads help people — but the sanctuary
must not stalk people to do it. Use **cookieless, first-party, on-site
events only** (e.g. GA4 without advertising cookies, or a privacy-first
counter). Never add tracking to **finance.html** or **journal-vault.html**.

Suggested conversions (events, not people — no names, no journal content,
no chat content ever leaves the device):

- [ ] Pressing **Play** on a track (Music & Playlists ad group).
- [ ] Completing a **breathing timer** (Mind Mode / calm ad group).
- [ ] Opening **Crisis Support** (support ad group — count the open, never
      the person's situation).
- [ ] Starting a game / finishing a level (Calming Games ad group).
- [ ] Saving a journal entry locally (count only, content stays private).
- [ ] Each conversion: define the trigger, test it fires once per action,
      and confirm no personal data is attached before it goes live.
- [ ] Document every conversion in the Privacy page (§6) in plain English.

## 8. Search Console query data as free keyword research

- [ ] Monthly: Search Console → **Performance → Search results**, look at
      the actual queries people already use to find the site.
- [ ] Note the top queries, top pages, and any query where the site ranks
      positions 4–20 (near-miss terms worth a better page or title).
- [ ] Use real queries to shape ad groups and landing-page wording — never
      invent keywords the site has no page for.
- [ ] Watch for crisis / help-seeking queries: those pages must be the
      strongest on the site, and ads must never outrank or obscure crisis help.
- [ ] Keep a one-line monthly note (date, top 5 queries, any new near-miss)
      so the pattern is visible over time.

## Day the CIO number arrives

1. Add the charity number to the footer, About page, and Privacy page.
2. Apply to Google for Nonprofits via Goodstack (review takes 2–14 business
   days) — from the **org account** (admin@pleadingsanity.co.uk).
3. In parallel: HMRC charitable tax exemption.
4. Once approved, activate all four: Google Workspace for Nonprofits,
   **Ad Grants ($10,000/month)**, YouTube Nonprofit Programme, Google Maps
   Platform credits.
5. Build the first Ad Grants campaigns only around the §4 landing pages,
   with the §7 conversions wired in, and re-run this whole checklist
   before launch.

## What this checklist deliberately does NOT do

- It does not create a Google for Nonprofits / Ad Grants account (blocked
  until CIO registration — CICs and unincorporated associations are not
  eligible, and there is no workaround).
- It does not add any tracking to finance.html or journal-vault.html.
- It does not change any crisis numbers or crisis wording anywhere on the site.
