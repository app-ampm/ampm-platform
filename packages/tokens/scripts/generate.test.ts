import { createRequire } from "node:module";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { colors, palette, surfaceScopes, type Hex } from "../src/colors.ts";
import {
  MIN_TEXT_CONTRAST,
  contrastPairs,
  surfaceColors,
  textColors,
} from "../src/contrast-pairs.ts";
import { opacity } from "../src/opacity.ts";
import { shadows } from "../src/shadows.ts";
import { webFontVariables } from "../src/typography.ts";
import { contrastFailures, scopePairs } from "./check-contrast.ts";
import { channels, contrast } from "./contrast.ts";
import { DARK_ROOT_SELECTOR, generate } from "./generate.ts";

const require = createRequire(import.meta.url);

interface LoadedPreset {
  darkMode: string;
  theme: {
    colors: Record<string, string>;
    fontFamily: Record<string, string[]>;
    opacity: Record<string, string>;
    extend: { letterSpacing: Record<string, string> };
  };
  plugins: unknown[];
}

function loadPreset(source: string): LoadedPreset {
  const module = { exports: {} as Record<string, unknown> };
  vm.runInNewContext(source, { module, exports: module.exports, require });
  return module.exports as unknown as LoadedPreset;
}

const isOneOf = (names: readonly string[], name: string): boolean => names.includes(name);

const PALETTE = new Set<string>(Object.values(palette));

describe("contrast", () => {
  it("measures black on white as 21:1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("passes every declared pair at its minimum", () => {
    expect(contrastFailures()).toEqual([]);
  });

  it("holds every pair to 4.5:1, with no exceptions", () => {
    expect(contrastPairs.filter((pair) => pair.min !== undefined)).toEqual([]);
  });

  it("checks every text strength on all three surfaces, on night, on day and on paper", () => {
    for (const scope of ["on-night", "on-day", "on-paper"] as const)
      for (const text of ["primary", "body", "muted", "accent", "alert"] as const)
        for (const on of ["surface", "surface-elevated", "surface-inset"] as const)
          expect(scopePairs()).toContainEqual(expect.objectContaining({ scope, text, on }));
  });

  it("checks the text and the main button on every coloured card", () => {
    for (const scope of Object.keys(surfaceScopes)) {
      expect(scopePairs()).toContainEqual(expect.objectContaining({ scope, text: "muted" }));
      expect(scopePairs()).toContainEqual(expect.objectContaining({ scope, text: "brand-ink" }));
    }
  });

  it("checks a card on both of the pages it can stand on", () => {
    for (const ground of ["on-night", "on-day"] as const)
      for (const scope of ["on-paper", "on-gold", "on-sangeet"] as const)
        expect(scopePairs()).toContainEqual(expect.objectContaining({ ground, scope }));
  });

  it("keeps the words of a page at 5.1:1 or better", () => {
    const words = scopePairs().filter(
      ({ ground, scope, text, on }) =>
        scope === "on-night" &&
        ground === "on-night" &&
        isOneOf(textColors, text) &&
        isOneOf(surfaceColors, on),
    );
    expect(words).toHaveLength(textColors.length * surfaceColors.length);
    for (const { text, on, ratio } of words)
      expect(ratio, `${text} on ${on}`).toBeGreaterThanOrEqual(5.1);
  });

  it("keeps the words of what is off readable, on night, on day and on paper", () => {
    const strength = Number(opacity["70"]);
    for (const scope of ["on-night", "on-day", "on-paper"] as const)
      for (const on of surfaceColors) {
        const { primary, [on]: ground } = surfaceScopes[scope] as Record<string, Hex>;
        if (!primary || !ground) throw new Error(`${scope} has no ${on}`);
        const under = channels(ground);
        const mixed = channels(primary).map((ink, at) =>
          Math.round(ink * strength + (under[at] ?? 0) * (1 - strength)),
        );
        const words = `#${mixed.map((part) => part.toString(16).padStart(2, "0")).join("")}` as Hex;
        expect(contrast(words, ground), `${scope} ${on}`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
  });

  it("would fail a colour that drops below the gate", () => {
    expect(contrast(colors["surface-inset"].dark, colors.surface.dark)).toBeLessThan(
      MIN_TEXT_CONTRAST,
    );
  });
});

describe("Dusk palette", () => {
  it("ignores the system's scheme: both hold the same value", () => {
    for (const token of Object.values(colors)) expect(token.light).toBe(token.dark);
  });

  it("draws every colour but the food marks straight from the palette", () => {
    for (const [name, token] of Object.entries(colors))
      if (!["food-veg", "food-non-veg"].includes(name)) expect(PALETTE).toContain(token.dark);
  });

  it("gives the four functions one quiet look: the name tells which it is", () => {
    const names = ["mehendi", "haldi", "sangeet", "wedding"] as const;
    expect(new Set(names.map((name) => colors[`function-${name}`].dark)).size).toBe(1);
    expect(new Set(names.map((name) => JSON.stringify(surfaceScopes[`on-${name}`]))).size).toBe(1);
  });

  it("stands the team's pages on the same ground as everybody's", () => {
    expect(surfaceScopes["on-day"]).toEqual(surfaceScopes["on-night"]);
  });

  it("makes the main button of an ivory card dark, and gold everywhere else on the page", () => {
    expect(surfaceScopes["on-paper"].brand).toBe(palette.obsidian);
    expect(colors.brand.dark).toBe(palette.gold);
  });

  it("draws a card's keyboard ring in the page's own colours", () => {
    const channels = (hex: Hex) =>
      [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ");
    for (const [ring, ground] of [
      ["halo-night", "on-night"],
      ["halo-day", "on-day"],
    ] as const) {
      expect(shadows[ring]).toContain(channels(surfaceScopes[ground].surface ?? "#000000"));
      expect(shadows[ring]).toContain(channels(surfaceScopes[ground].focus ?? "#000000"));
    }
  });

  it("undoes any scope with on-night", () => {
    for (const [name, token] of Object.entries(colors)) {
      // The track is one step in from what it lies on, and a panel is already a step up.
      if (name === "track") continue;
      expect(surfaceScopes["on-night"]).toHaveProperty(name, token.dark);
    }
    expect(surfaceScopes["on-night"].track).toBe(palette.panelIn);
  });

  it("gives the spacing steps in pixels for layout maths", async () => {
    const { spacingPx } = await import("../src/spacing.ts");
    expect(spacingPx["6.5"]).toBe(26);
    expect(spacingPx["4.5"]).toBe(18);
    expect(spacingPx.px).toBe(1);
  });

  it("offers the opacity steps the parts press, hover and dim with", () => {
    for (const step of ["8", "12", "45", "70", "85", "90"]) expect(opacity).toHaveProperty(step);
  });
});

describe("generate", () => {
  const outputs = generate();

  it("emits the native preset with class dark mode and semantic colours only", () => {
    const preset = loadPreset(outputs.preset);
    expect(preset.darkMode).toBe("class");
    expect(preset.theme.colors.brand).toBe("rgb(var(--color-brand) / <alpha-value>)");
    expect(preset.theme.colors.highlight).toBe("rgb(var(--color-highlight) / <alpha-value>)");
    expect(preset.theme.colors).not.toHaveProperty("blue");
    expect(preset.theme.colors).not.toHaveProperty("gold");
    expect(preset.theme.opacity["16"]).toBe("0.16");
    expect(preset.theme.extend.letterSpacing.wordmark).toBe("0.06em");
    expect(preset.theme.fontFamily.display?.[0]).toBe("CormorantGaramond-Medium");
    expect(preset.theme.fontFamily.quote?.[0]).toBe("CormorantGaramond-Medium");
    expect(preset.plugins).toHaveLength(2);
  });

  it("repeats the families under extend so NativeWind's system-font extension cannot win", () => {
    // NativeWind's native preset extends sans, serif and mono with platform fonts, and any preset's
    // extend outranks every theme; the tokens preset comes second, so its extend has the last word.
    const preset = loadPreset(outputs.preset) as LoadedPreset & {
      theme: { extend: { fontFamily: Record<string, string[]> } };
    };
    expect(preset.theme.extend.fontFamily.sans?.[0]).toBe("Manrope-Regular");
    expect(preset.theme.extend.fontFamily.mono?.[0]).toBe("Manrope-SemiBold");
  });

  it("emits the web preset with next/font variables and the web variant", () => {
    const preset = loadPreset(outputs.webPreset);
    expect(preset.theme.fontFamily.display?.[0]).toBe(
      `var(${webFontVariables.display}, Cormorant Garamond)`,
    );
    expect(preset.theme.fontFamily["sans-semibold"]?.[0]).toBe(
      `var(${webFontVariables.sans}, Manrope)`,
    );
    // Hindi, on the guest pages: neither Manrope nor Cormorant Garamond draws Devanagari.
    expect(preset.theme.fontFamily.sans?.[1]).toBe(`var(${webFontVariables.hindi}, Manrope)`);
    expect(preset.theme.fontFamily.display?.[1]).toBe(
      `var(${webFontVariables.devanagari}, Cormorant Garamond)`,
    );
    expect(preset.theme.colors.surface).toBe("rgb(var(--color-surface) / <alpha-value>)");
    expect(outputs.webPreset).toContain('addVariant("web", "&")');
    expect(preset.plugins).toHaveLength(4);
  });

  it("puts the same variables on :root and .dark:root", () => {
    expect(outputs.preset).toContain(`"${DARK_ROOT_SELECTOR}": {`);
    expect(outputs.css).toMatch(/^:root \{/m);
    expect(outputs.css).toContain(`${DARK_ROOT_SELECTOR} {`);
    expect(outputs.css).toContain("--color-surface: 21 21 21;");
    expect(outputs.css).toContain("--color-highlight: 74 68 58;");
    expect(outputs.css).toContain("color-scheme: dark;");
  });

  it("writes each surface scope as a class that only re-points variables", () => {
    for (const scope of Object.keys(surfaceScopes)) {
      expect(outputs.css).toContain(`.${scope} {`);
      expect(outputs.preset).toContain(`".${scope}": {`);
      expect(outputs.webPreset).toContain(`".${scope}": {`);
    }
    const paper = /\.on-paper \{([^}]*)\}/.exec(outputs.css)?.[1] ?? "";
    expect(paper).toContain("--color-surface: 245 240 231;");
    expect(paper).toContain("--color-primary: 21 21 21;");
    expect(paper.split(";").filter((line) => line.trim() && !line.includes("--color-"))).toEqual(
      [],
    );
  });

  it("makes a part ready for a scope without touching a colour", () => {
    const ready = /\.scope-ready \{([^}]*)\}/.exec(outputs.css)?.[1] ?? "";
    // NativeWind leaves out a variable nothing reads, and the class would then do nothing on a phone.
    expect(ready).toContain("--scope-ready: 1;");
    expect(ready).toContain("var(--scope-ready);");
    expect(ready).not.toContain("--color-");
    for (const preset of [outputs.preset, outputs.webPreset])
      expect(preset).toContain('".scope-ready": {');
  });

  it("writes the colours of what is printed as plain values, readable on white paper", () => {
    const { print, printTypes } = generate();
    const values = /export const printColors = (\{[^}]*\})/.exec(print)?.[1];
    const inks: Record<string, Hex> = JSON.parse(values ?? "{}");
    expect(Object.keys(inks)).toEqual(["ink", "muted", "accent", "line", "shade"]);
    for (const ink of ["ink", "muted", "accent"]) {
      expect(contrast(inks[ink] ?? "#FFFFFF", "#FFFFFF"), ink).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
      expect(printTypes).toContain(`${ink}: string`);
    }
  });

  it("types the presets as a Tailwind Config", () => {
    expect(outputs.types).toContain("export = preset;");
  });
});
