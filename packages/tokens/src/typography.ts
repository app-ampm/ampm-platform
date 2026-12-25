/**
 * Type tokens: Festival Night. Rozha One for headlines, names and big numbers (and Devanagari
 * greetings), Manrope for everything read or pressed and all data (tabular numerals replace the retired
 * monospace), Gilda Display for the wordmark and quotes only.
 *
 * React Native cannot pick a weight inside a custom family, so each weight that is used is its own
 * family, named after the face (`Manrope-SemiBold`); the Expo app loads the faces under exactly these
 * names with expo-font (`fontFaces`), so `font-sans-semibold` means the same on iOS, Android and the
 * Expo web export. The Next.js site loads the same families with next/font and reaches them through
 * the CSS variables in `webFontVariables` (the web preset maps every family to its variable).
 *
 * Rozha One and Gilda Display each ship one weight (400): never synthesise a bold (`font-synthesis: none` on the web, and
 * the Text component ignores `weight` on display variants). Sizes keep Tailwind's t-shirt names so
 * `text-lg` reads the same everywhere and tailwind-merge can tell a size from a colour.
 */
const sansFallback = ["system-ui", "-apple-system", "Segoe UI", "sans-serif"];
const displayFallback = ["Georgia", "serif"];

/** The face names the Expo app registers; the first entry of each family below. */
export const fontFaces = {
  display: "RozhaOne-Regular",
  quote: "GildaDisplay-Regular",
  sans: "Manrope-Regular",
  sansMedium: "Manrope-Medium",
  sansSemibold: "Manrope-SemiBold",
  sansBold: "Manrope-Bold",
  sansExtrabold: "Manrope-ExtraBold",
  /** The same face as `display`, so it is loaded once: Rozha One draws both scripts. */
  devanagari: "RozhaOne-Regular",
} as const;

export const fontFamily = {
  display: [fontFaces.display, "Rozha One", ...displayFallback],
  quote: [fontFaces.quote, "Gilda Display", ...displayFallback],
  sans: [fontFaces.sans, "Manrope", ...sansFallback],
  "sans-medium": [fontFaces.sansMedium, "Manrope", ...sansFallback],
  "sans-semibold": [fontFaces.sansSemibold, "Manrope", ...sansFallback],
  "sans-bold": [fontFaces.sansBold, "Manrope", ...sansFallback],
  "sans-extrabold": [fontFaces.sansExtrabold, "Manrope", ...sansFallback],
  devanagari: [fontFaces.devanagari, "Rozha One", ...displayFallback],
  // Retired: data is `font-sans-semibold tabular-nums` (the Text `data` variant). Kept as an alias so
  // an old `font-mono` still renders Manrope instead of falling back to the platform monospace.
  mono: [fontFaces.sansSemibold, "Manrope", ...sansFallback],
} as const;

/**
 * The CSS variables the Next.js site's next/font loaders declare (apps/web/src/app/fonts.ts), one per
 * typeface; the web preset points every family at its variable. next/font needs literal option values,
 * so the site spells these names out and a test checks they match.
 */
export const webFontVariables = {
  display: "--font-display",
  quote: "--font-quote",
  sans: "--font-sans",
  devanagari: "--font-devanagari",
  /** Noto Sans Devanagari, on the site alone: what Manrope cannot draw, on the guest pages in Hindi (D-371). */
  hindi: "--font-hindi",
} as const;

/** Which typeface each family uses on the web (the weight comes from the `font-*` weight class). */
export const webFontFamilyTypeface = {
  display: "display",
  quote: "quote",
  sans: "sans",
  "sans-medium": "sans",
  "sans-semibold": "sans",
  "sans-bold": "sans",
  "sans-extrabold": "sans",
  devanagari: "devanagari",
  mono: "sans",
} as const satisfies Record<keyof typeof fontFamily, keyof typeof webFontVariables>;

/**
 * What draws the letters a typeface has none of, on the web: Hindi beside Manrope in a sentence, and Rozha One's own
 * Devanagari, which next/font serves as a file of its own, in a headline.
 */
export const webScriptFallback = {
  sans: "hindi",
  display: "devanagari",
} as const satisfies Partial<Record<keyof typeof webFontVariables, keyof typeof webFontVariables>>;

/**
 * `text-*`: font size with its line height, both in rem (Festival Night §2). From `2xl` up they are Rozha
 * One sizes, set tight: card titles 24, screen titles 36 on a phone and 44 at a desk, a portal page's
 * title 52, website heroes 64 and 88. Nothing a person reads is under 13; 12 is for tab labels and count
 * badges only.
 */
export const fontSize = {
  "2xs": ["0.75rem", { lineHeight: "1rem" }], // 12 · tab labels and count badges, nothing else
  xs: ["0.8125rem", { lineHeight: "1.125rem" }], // 13 · chips, captions
  sm: ["0.875rem", { lineHeight: "1.25rem" }], // 14 · secondary text, eyebrows
  md: ["0.9375rem", { lineHeight: "1.375rem" }], // 15 · secondary text and labels at a desk, small buttons
  base: ["1rem", { lineHeight: "1.5rem" }], // 16 · body, buttons, what is typed in a field
  lg: ["1.0625rem", { lineHeight: "1.5rem" }], // 17 · row titles
  xl: ["1.25rem", { lineHeight: "1.75rem" }], // 20 · lead paragraph
  "2xl": ["1.5rem", { lineHeight: "1.625rem" }], // 24 · display: card title
  "3xl": ["1.875rem", { lineHeight: "2rem" }], // 30 · display: a large card's title
  "4xl": ["2.25rem", { lineHeight: "2.375rem" }], // 36 · display: screen title (phone)
  "5xl": ["2.75rem", { lineHeight: "2.875rem" }], // 44 · display: screen title (desktop), big numbers
  "5.5xl": ["3.25rem", { lineHeight: "3.375rem" }], // 52 · display: a portal page's title (desktop)
  "6xl": ["4rem", { lineHeight: "4rem" }], // 64 · display: website page title
  "7xl": ["5.5rem", { lineHeight: "5.25rem" }], // 88 · display: website hero (0.95)
} as const;

export const fontWeight = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
} as const;

/** `tracking-wordmark`, for the wordmark alone (Tailwind's own steps stay available). */
export const letterSpacing = {
  wordmark: "0.1em",
} as const;
