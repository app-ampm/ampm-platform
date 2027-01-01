import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { fontFaces } from "../../../packages/tokens/src/typography.ts";

/* The web export's typefaces (D-349): every name the tokens use, each file there, and the letters AMPM writes. */

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(APP, "src/lib/app-fonts.css"), "utf8");
const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, body]) => ({
  name: /font-family: "?([^";]+)"?/.exec(body)?.[1],
  file: /url\("([^"]+)"\)/.exec(body)?.[1],
  weight: Number(/font-weight: (\d+)/.exec(body)?.[1]),
  ranges: [...body.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)].map(([, from, to = from]) => [
    parseInt(from, 16),
    parseInt(to, 16),
  ]),
}));

/** The files a browser fetches to draw these letters in this face. */
const filesFor = (name, letters) => [
  ...new Set(
    [...letters].map((letter) => {
      const code = letter.codePointAt(0);
      const draws = ({ ranges }) => ranges.some(([from, to]) => code >= from && code <= to);
      return faces.find((face) => face.name === name && draws(face))?.file ?? `none for ${letter}`;
    }),
  ),
];

describe("the typefaces of the web export", () => {
  it("are declared under the tokens' names, with files that are there", () => {
    assert.deepEqual(new Set(faces.map(({ name }) => name)), new Set(Object.values(fontFaces)));
    for (const { file } of faces) assert.ok(existsSync(join(APP, "public", file)), file);
  });

  it("draw each weight of Manrope from its one file", () => {
    const { sans, sansMedium, sansSemibold, sansBold, sansExtrabold } = fontFaces;
    const weights = faces.filter(({ file }) => file === "/fonts/manrope-latin.woff2");
    assert.deepEqual(Object.fromEntries(weights.map(({ name, weight }) => [name, weight])), {
      [sans]: 400,
      [sansMedium]: 500,
      [sansSemibold]: 600,
      [sansBold]: 700,
      [sansExtrabold]: 800,
    });
  });

  it("draw both weights of Cormorant Garamond from its one file", () => {
    const file = "/fonts/cormorant-garamond-latin.woff2";
    const weights = faces.filter((face) => face.file === file);
    assert.deepEqual(Object.fromEntries(weights.map(({ name, weight }) => [name, weight])), {
      [fontFaces.display]: 500,
      [fontFaces.displaySemibold]: 600,
    });
  });

  it("fetch a file for everyday words, one more for a price, and Hindi only for Hindi", () => {
    const { display } = fontFaces;
    const everyday = filesFor(display, "Ananya & Kabir’s day: 14 to 16 Feb… “é” · 6 × 4");
    assert.deepEqual(everyday, ["/fonts/cormorant-garamond-latin.woff2"]);
    assert.deepEqual(filesFor(display, "₹"), ["/fonts/cormorant-garamond-latin-ext.woff2"]);
    assert.deepEqual(filesFor(display, "शुभ विवाह".replace(" ", "")), [
      "/fonts/tiro-devanagari-hindi-devanagari.woff2",
    ]);
  });

  it("keep what everybody waits for small", () => {
    const first = new Set(faces.map(({ file }) => file).filter((file) => /-latin\./.test(file)));
    const bytes = [...first].reduce(
      (sum, file) => sum + statSync(join(APP, "public", file)).size,
      0,
    );
    assert.ok(bytes < 60_000, `${bytes} bytes`);
  });
});
