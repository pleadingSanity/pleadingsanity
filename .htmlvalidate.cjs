// .htmlvalidate.cjs — html-validate config for Pleading Sanity.
//
// This repo is a hand-built static site. The Netlify build plugin
// `netlify-plugin-html-validate` runs `html-validate --ext html .` from the
// repo root, so it reads this file.
//
// ONE rule is turned off, deliberately and openly (11 Dec 2026, PR: HTML
// validity fix). Everything else runs on the recommended preset:
//
//   no-inline-style — OFF.
//   Why: the site uses inline `style="..."` attributes as a deliberate,
//   long-standing pattern (1,636 of them across 98 pages, 644 distinct
//   values, many driven by per-page CSS variables such as
//   var(--muted-light)). The Content-Security-Policy in netlify.toml
//   explicitly allows `style-src 'unsafe-inline'`, so inline styles are
//   an approved part of the design, not an accident. Moving all 1,636 to
//   CSS classes would be wildly invasive, would risk breaking the visual
//   design on nearly every page, and would not make the site any safer or
//   more correct. New pages should still prefer classes where it is easy;
//   this switch only stops the validator failing the deploy over a pattern
//   the site has chosen on purpose.
//
// Every other html-validate error was fixed in the HTML itself (self-closing
// void elements, DOCTYPE case, missing type/scope/href/src attributes,
// redundant roles, trailing whitespace, raw "&", and more). The handful of
// places where valid HTML trips a validator limitation (e.g. <dialog>,
// form method="dialog", custom radio/progressbar ARIA patterns) are marked
// with an inline `<!-- [html-validate-disable-next ...] -->` comment at the
// exact line, with the reason written next to it — not hidden in config.
module.exports = {
  extends: ["html-validate:recommended"],
  rules: {
    "no-inline-style": "off",
  },
};
