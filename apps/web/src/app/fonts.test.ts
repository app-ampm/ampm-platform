import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { webFontVariables } from "@ampm/tokens";

// next/font cannot run under Vitest, so the loaders' literal options are checked in the source.
const source = readFileSync(fileURLToPath(new URL("fonts.ts", import.meta.url)), "utf8");

describe("site fonts", () => {
  it("declares exactly the CSS variables the tokens' web preset reads", () => {
    for (const variable of Object.values(webFontVariables))
      expect(source).toContain(`variable: "${variable}"`);
  });

  it("loads the Dusk typefaces, with the letters the rupee sign is in", () => {
    for (const face of ["Cormorant_Garamond", "Manrope", "Tiro_Devanagari_Hindi"])
      expect(source).toContain(`${face}({`);
    expect(source.match(/"latin-ext"/g)).toHaveLength(2);
  });

  it("has a page fetch the Hindi faces only once it shows some Hindi", () => {
    for (const name of ["devanagari", "hindi"]) {
      const loader = new RegExp(`const ${name} = \\w+\\(\\{[^}]*\\}\\)`).exec(source)?.[0];
      expect(loader).toContain("preload: false");
    }
  });
});
