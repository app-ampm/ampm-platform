import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { colors } from "../../../packages/tokens/src/colors.ts";
import { fontFaces } from "../../../packages/tokens/src/typography.ts";

/*
 * The page a browser gets before any of the app's code (D-351). It can't read the tokens or import anything, so what it
 * copies from them is checked here.
 */

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(APP, "public/index.html"), "utf8").replace(/\s+/g, " ");
const css = readFileSync(join(APP, "src/lib/app-fonts.css"), "utf8");
const all = (text, pattern) => [...text.matchAll(pattern)].map(([, found]) => found);

describe("the page before the app's code", () => {
  it("asks at once for the files of everyday text, under the addresses the styles use", () => {
    const early = all(
      html,
      /rel="preload" href="(\/fonts\/[^"]+)" as="font" type="font\/woff2" crossorigin/g,
    );
    const everyday = new Set(all(css, /url\("([^"]+-latin\.woff2)"\)/g));
    assert.deepEqual(new Set(early), everyday);
    for (const file of early) assert.ok(existsSync(join(APP, "public", file)), file);
  });

  it("takes its colours and typefaces from the tokens", () => {
    const { surface, primary, muted, accent, "surface-inset": inset } = colors;
    const own = [surface, primary, muted, accent, inset].map(({ dark }) => dark.toLowerCase());
    assert.deepEqual(new Set(all(html, /(#[\da-f]{6})\b/g)), new Set(own));
    const faces = new Set(Object.values(fontFaces));
    for (const face of all(html, /font: [^"]*"([^"]+)"/g)) assert.ok(faces.has(face), face);
  });

  it("holds no script of its own: the site's rules allow none", () => {
    assert.ok(!/<script|\son\w+=/i.test(html));
  });

  it("leaves a place for the app and the picture it takes away", () => {
    assert.match(html, /<div id="root"><\/div>/);
    assert.match(html, /<div id="start-picture">/);
    assert.match(
      readFileSync(join(APP, "src/lib/start-picture.web.ts"), "utf8"),
      /"start-picture"/,
    );
  });
});
