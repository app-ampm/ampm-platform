/**
 * The generator behind `pnpm tokens:build` (scripts/build.ts writes what this returns):
 *   tailwind.preset.cjs       the preset the Expo app loads after NativeWind's (`presets: [nativewind, preset]`)
 *   tailwind.preset.web.cjs   the Next.js site's preset: the same theme, fonts through next/font variables,
 *                             and the `web:` variant so classes shared with packages/ui mean the same there
 *   tailwind.preset.d.cts     the type of both presets
 *   tokens.css                the CSS variables, for contexts without Tailwind
 *
 * Colours become CSS variables holding RGB channels (`--color-brand: 183 154 104`) and the presets map
 * them as `rgb(var(--color-brand) / <alpha-value>)`, so `bg-brand/14` works with any step in
 * opacity.ts. The system's scheme changes nothing: `:root` and `.dark:root` (the selector NativeWind's compiler
 * recognises for class dark mode) hold the same values.
 */
import { breakpoints } from "../src/breakpoints.ts";
import { colors, scopeReady, surfaceScopes } from "../src/colors.ts";
import { layers } from "../src/layers.ts";
import { duration, easing } from "../src/motion.ts";
import { opacity } from "../src/opacity.ts";
import { borderWidth, radii } from "../src/radii.ts";
import { shadows } from "../src/shadows.ts";
import { flexShares, sizes, spacing } from "../src/spacing.ts";
import {
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  webFontFamilyTypeface,
  webFontVariables,
  webScriptFallback,
} from "../src/typography.ts";
import { checkContrast } from "./check-contrast.ts";
import { channels } from "./contrast.ts";

export const LIGHT_ROOT_SELECTOR = ":root";
export const DARK_ROOT_SELECTOR = ".dark:root";

type Scheme = "light" | "dark";
type FamilyName = keyof typeof fontFamily;
type ScriptFace = keyof typeof webScriptFallback;

export interface Outputs {
  readonly preset: string;
  readonly webPreset: string;
  readonly types: string;
  readonly css: string;
  /** The few plain values a PDF is printed with. */
  readonly print: string;
  readonly printTypes: string;
}

function colorVariables(scheme: Scheme): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, token] of Object.entries(colors)) {
    out[`--color-${name}`] = channels(token[scheme]).join(" ");
  }
  return out;
}

function cssFontList(stack: readonly string[]): string {
  return stack.map((f) => (/\s/.test(f) && !f.startsWith("var(") ? `"${f}"` : f)).join(", ");
}

function fontVariables(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, stack] of Object.entries(fontFamily))
    out[`--font-${name}`] = cssFontList(stack);
  return out;
}

/**
 * The site's families: each typeface's next/font variable first (falling back to the family name, so
 * the declaration stays valid where the variable is missing), then the typeface that draws the letters it
 * has none of, then the system fallbacks. The face names the Expo app registers are dropped; next/font
 * serves every weight of the one family.
 */
function webFontFamily(): Record<FamilyName, string[]> {
  const out = {} as Record<FamilyName, string[]>;
  for (const [name, stack] of Object.entries(fontFamily) as [FamilyName, readonly string[]][]) {
    const typeface = webFontFamilyTypeface[name];
    const [, family, ...fallback] = stack;
    const script = typeface in webScriptFallback ? webScriptFallback[typeface as ScriptFace] : null;
    out[name] = [
      `var(${webFontVariables[typeface]}, ${family})`,
      ...(script === null ? [] : [`var(${webFontVariables[script]}, ${family})`]),
      ...fallback,
    ];
  }
  return out;
}

/** On the site a weight family also sets its weight, since next/font serves one family for all weights. */
const WEB_WEIGHT_UTILITIES = {
  ".font-display": { fontWeight: fontWeight.medium },
  ".font-display-semibold": { fontWeight: fontWeight.semibold },
  ".font-display-italic": { fontWeight: fontWeight.medium, fontStyle: "italic" },
  ".font-sans-medium": { fontWeight: fontWeight.medium },
  ".font-sans-semibold": { fontWeight: fontWeight.semibold },
  ".font-sans-bold": { fontWeight: fontWeight.bold },
  ".font-sans-extrabold": { fontWeight: fontWeight.extrabold },
  ".font-mono": { fontWeight: fontWeight.semibold, fontVariantNumeric: "tabular-nums" },
};

function presetColors(): Record<string, string> {
  const out: Record<string, string> = {
    transparent: "transparent",
    current: "currentColor",
    inherit: "inherit",
  };
  for (const name of Object.keys(colors)) {
    out[name] = `rgb(var(--color-${name}) / <alpha-value>)`;
  }
  return out;
}

/** On a phone in points, as NativeWind reads them. */
function screens(): Record<string, string> {
  return Object.fromEntries(Object.entries(breakpoints).map(([name, px]) => [name, `${px}px`]));
}

/** What one rem is where nobody changed the browser's text size. */
const USUAL_REM = 16;

/** In a browser from its own text size, as every other size: larger text takes the step that has room for it. */
function webScreens(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(breakpoints).map(([name, px]) => [name, `${px / USUAL_REM}rem`]),
  );
}

/** From 42 up a title or a figure grows to 1.3 times its size at most, as `Text` holds it on a phone, so no word breaks. */
const HELD_FROM = 42;
const MOST_GROWTH = 1.3;

function held(rem: string): string {
  const px = parseFloat(rem) * USUAL_REM * MOST_GROWTH;
  return `min(${rem}, ${Number(px.toFixed(1))}px)`;
}

/** The type scale in a browser, whose text may be set to twice its size. */
function webFontSize() {
  return Object.fromEntries(
    Object.entries(fontSize).map(([name, [size, { lineHeight }]]) =>
      parseFloat(size) * USUAL_REM < HELD_FROM
        ? [name, [size, { lineHeight }]]
        : [name, [held(size), { lineHeight: held(lineHeight) }]],
    ),
  );
}

interface Steps {
  readonly screens: Record<string, string>;
  readonly fontSize: object;
}

const PHONE: Steps = { screens: screens(), fontSize };
const BROWSER: Steps = { screens: webScreens(), fontSize: webFontSize() };

function theme(families: Record<string, readonly string[]>, steps: Steps) {
  return {
    colors: presetColors(),
    spacing,
    borderRadius: radii,
    borderWidth,
    fontFamily: families,
    fontSize: steps.fontSize,
    fontWeight,
    boxShadow: shadows,
    opacity,
    screens: steps.screens,
    zIndex: layers,
    transitionDuration: duration,
    transitionTimingFunction: easing,
    extend: {
      // NativeWind's native preset extends `sans`, `serif` and `mono` with the platform's system fonts,
      // and a preset's `extend` outranks every preset's `theme`; repeating the families here (this preset
      // comes after NativeWind's) keeps `font-sans` on Manrope on iOS and Android.
      fontFamily: families,
      height: sizes,
      minHeight: sizes,
      width: sizes,
      minWidth: sizes,
      maxWidth: sizes,
      flex: flexShares,
      letterSpacing,
    },
  };
}

function variables(): Record<string, Record<string, string>> {
  return {
    [LIGHT_ROOT_SELECTOR]: colorVariables("light"),
    [DARK_ROOT_SELECTOR]: colorVariables("dark"),
  };
}

/**
 * `.on-ivory { --color-surface: …; }`: each scope re-points the variables for what it holds, and
 * `.scope-ready` sets one that no colour reads.
 */
function scopeClasses(): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const [scope, overrides] of Object.entries(surfaceScopes)) {
    out[`.${scope}`] = Object.fromEntries(
      Object.entries(overrides).map(([name, hex]) => [`--color-${name}`, channels(hex).join(" ")]),
    );
  }
  for (const [name, variables] of Object.entries(scopeReady)) out[`.${name}`] = { ...variables };
  return out;
}

const header =
  "/* Generated by `pnpm tokens:build` from packages/tokens/src. Do not edit; change the tokens and rebuild. */";

function json(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(/\n/g, "\n  ");
}

function presetSource(): string {
  return [
    header,
    '"use strict";',
    'const plugin = require("tailwindcss/plugin");',
    "",
    "/** The colour variables; Dusk is dark only, so both schemes hold the same values. */",
    `const variables = ${JSON.stringify(variables(), null, 2)};`,
    "",
    "/** What a coloured surface changes for everything inside it (`on-ivory bg-surface`). */",
    `const scopes = ${JSON.stringify(scopeClasses(), null, 2)};`,
    "",
    '/** @type {import("tailwindcss").Config} */',
    "module.exports = {",
    '  darkMode: "class",',
    `  theme: ${json(theme(fontFamily, PHONE))},`,
    "  plugins: [",
    "    plugin(({ addBase }) => addBase(variables)),",
    "    plugin(({ addComponents }) => addComponents(scopes)),",
    "  ],",
    "};",
    "",
  ].join("\n");
}

function webPresetSource(): string {
  return [
    header,
    '"use strict";',
    'const plugin = require("tailwindcss/plugin");',
    "",
    "/** The colour variables; Dusk is dark only, so both schemes hold the same values. */",
    `const variables = ${JSON.stringify(variables(), null, 2)};`,
    "",
    "/** What a coloured surface changes for everything inside it (`on-ivory bg-surface`). */",
    `const scopes = ${JSON.stringify(scopeClasses(), null, 2)};`,
    "",
    "/** A weight family also sets its weight here: next/font serves one family for every weight. */",
    `const weightUtilities = ${JSON.stringify(WEB_WEIGHT_UTILITIES, null, 2)};`,
    "",
    '/** @type {import("tailwindcss").Config} */',
    "module.exports = {",
    '  darkMode: "class",',
    `  theme: ${json(theme(webFontFamily(), BROWSER))},`,
    "  plugins: [",
    "    plugin(({ addBase }) => addBase(variables)),",
    "    plugin(({ addComponents }) => addComponents(scopes)),",
    "    // The site is always the web: `web:` classes shared with packages/ui apply, as on Expo's web export.",
    '    plugin(({ addVariant }) => addVariant("web", "&")),',
    "    plugin(({ addUtilities }) => addUtilities(weightUtilities)),",
    "  ],",
    "};",
    "",
  ].join("\n");
}

function presetTypes(): string {
  return [
    header,
    'import type { Config } from "tailwindcss";',
    "declare const preset: Config;",
    "export = preset;",
    "",
  ].join("\n");
}

function cssSource(): string {
  const block = (selector: string, vars: Record<string, string>) =>
    `${selector} {\n${Object.entries(vars)
      .map(([k, v]) => `  ${k}: ${v};`)
      .join("\n")}\n}`;
  const root = { "color-scheme": "dark", ...colorVariables("light"), ...fontVariables() };
  return [
    header,
    block(LIGHT_ROOT_SELECTOR, root),
    block(DARK_ROOT_SELECTOR, colorVariables("dark")),
    ...Object.entries(scopeClasses()).map(([selector, vars]) => block(selector, vars)),
    "",
  ].join("\n\n");
}

/**
 * What AMPM prints on paper (the PDFs the API makes), as plain values: a server has no stylesheet to read a
 * variable from. The colours of an ivory card, on a page that is white.
 */
const PRINT = {
  ink: surfaceScopes["on-ivory"].primary,
  muted: surfaceScopes["on-ivory"].muted,
  accent: surfaceScopes["on-ivory"].accent,
  line: surfaceScopes["on-ivory"].subtle,
  shade: surfaceScopes["on-ivory"]["surface-elevated"],
} as const;

const printSource = (): string =>
  `${header}\n\nexport const printColors = ${JSON.stringify(PRINT, null, 2)};\n`;

function printTypes(): string {
  const fields = Object.keys(PRINT).map((name) => `  readonly ${name}: string;`);
  return [header, "export declare const printColors: {", ...fields, "};", ""].join("\n");
}

/** Checks the contrast gate, then returns the files' contents. */
export function generate(): Outputs {
  checkContrast();
  return {
    preset: presetSource(),
    webPreset: webPresetSource(),
    types: presetTypes(),
    css: cssSource(),
    print: printSource(),
    printTypes: printTypes(),
  };
}
