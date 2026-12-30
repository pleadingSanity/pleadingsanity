import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert";
const css = readFileSync(new URL("../css/ps-in-space.css", import.meta.url), "utf8");
const js = readFileSync(new URL("../js/ps-in-space.js", import.meta.url), "utf8");
assert.match(css, /pillars-800\.webp/);
assert.match(css, /border-radius:min\(var\(--ps-orb-radius\)/);
assert.doesNotMatch(css, /^img\{/m);
assert.match(css, /data-theme="light"/);
assert.match(js, /scrollHeight/); // progress-capped parallax, no exposed edge
assert.match(js, /0\.10/);
assert.match(css, /prefers-reduced-motion/);
assert.match(js, /requestAnimationFrame/);
assert.match(js, /prefers-reduced-motion/);
const pages = readdirSync(new URL("../", import.meta.url)).filter(f => f.endsWith(".html"));
assert.ok(pages.length >= 90, pages.length);
for (const p of pages) {
  const html = readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.ok(html.includes("ps-in-space.css"), p + " css");
  assert.ok(html.includes("ps-in-space.js"), p + " js");
  // script must sit at real document end, never inside a JS template literal
  const tagAt = html.lastIndexOf("ps-in-space.js");
  assert.ok(tagAt > html.lastIndexOf("</footer>") || !html.includes("</footer>"), p + " script after footer");
  assert.ok(html.indexOf("</body>", tagAt) > tagAt, p + " script before final body close");
}
console.log("ps-in-space tests pass", pages.length, "pages");
