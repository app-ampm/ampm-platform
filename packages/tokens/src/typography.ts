/**
 * Type tokens: Dusk. Cormorant Garamond for headlines, names and big numbers, Manrope for everything read or
 * pressed and all data (tabular numerals replace the retired monospace), Tiro Devanagari Hindi for Hindi headlines
 * and greetings.
 *
 * React Native cannot pick a weight inside a custom family, so each weight that is used is its own
 * family, named after the face (`Manrope-SemiBold`); the Expo app loads the faces under exactly these
 * names with expo-font (`fontFaces`), so `font-sans-semibold` means the same on iOS, Android and the
 * Expo web export. The Next.js site loads the same families with next/font and reaches them through
 * the CSS variables in `webFontVariables` (the web preset maps every family to its variable).
 *
 * Cormorant Garamond has two weights: 500 for headlines (`font-display`), 600 for large figures
 * (`font-display-semibold`), and its slanted 500 for the name AMPMverse, the sign between two names and a
 * family's notes (`font-display-italic`). Its own digits hang below the line: never use any of them without
 * `lining-nums` (packages/ui, text.styles.ts). Never synthesise a bold
 * (`font-synthesis: none` on the web, and the Text component ignores `weight` on display variants). Sizes keep
 * Tailwind's t-shirt names so `text-lg` reads the same everywhere and tailwind-merge can tell a size from a colour.
 */
const sansFallback = ["system-ui", "-apple-system", "Segoe UI", "sans-serif"];
const displayFallback = ["Georgia", "serif"];

/** The face names the Expo app registers; the first entry of each family below. */
export const fontFaces = {
  display: "CormorantGaramond-Medium",
  displaySemibold: "CormorantGaramond-SemiBold",
  displayItalic: "CormorantGaramond-MediumItalic",
  sans: "Manrope-Regular",
  sansMedium: "Manrope-Medium",
  sansSemibold: "Manrope-SemiBold",
  sansBold: "Manrope-Bold",
  sansExtrabold: "Manrope-ExtraBold",
  devanagari: "TiroDevanagariHindi-Regular",
} as const;

/**
 * How high a line of these faces is by their own measure, in parts of the size (the file's ascent and descent). Dusk sets
 * headlines tighter than that, and a phone then has to be told where the letters go (packages/ui, with-letter-room.tsx).
 */
export const ownLine: Readonly<Record<string, number>> = {
  [fontFaces.display]: 1.211,
  [fontFaces.displaySemibold]: 1.211,
  [fontFaces.displayItalic]: 1.211,
};

export const fontFamily = {
  display: [fontFaces.display, "Cormorant Garamond", ...displayFallback],
  "display-semibold": [fontFaces.displaySemibold, "Cormorant Garamond", ...displayFallback],
  // The "verse" of AMPMverse, the sign between two names, and a family's own notes.
  "display-italic": [fontFaces.displayItalic, "Cormorant Garamond", ...displayFallback],
  sans: [fontFaces.sans, "Manrope", ...sansFallback],
  "sans-medium": [fontFaces.sansMedium, "Manrope", ...sansFallback],
  "sans-semibold": [fontFaces.sansSemibold, "Manrope", ...sansFallback],
  "sans-bold": [fontFaces.sansBold, "Manrope", ...sansFallback],
  "sans-extrabold": [fontFaces.sansExtrabold, "Manrope", ...sansFallback],
  devanagari: [fontFaces.devanagari, "Tiro Devanagari Hindi", ...displayFallback],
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
  displayItalic: "--font-display-italic",
  sans: "--font-sans",
  devanagari: "--font-devanagari",
  /** Noto Sans Devanagari, on the site alone: what Manrope cannot draw, on the guest pages in Hindi (D-371). */
  hindi: "--font-hindi",
} as const;

/** Which typeface each family uses on the web (the weight comes from the `font-*` weight class). */
export const webFontFamilyTypeface = {
  display: "display",
  "display-semibold": "display",
  "display-italic": "displayItalic",
  sans: "sans",
  "sans-medium": "sans",
  "sans-semibold": "sans",
  "sans-bold": "sans",
  "sans-extrabold": "sans",
  devanagari: "devanagari",
  mono: "sans",
} as const satisfies Record<keyof typeof fontFamily, keyof typeof webFontVariables>;

/**
 * What draws the letters a typeface has none of, on the web: Hindi beside Manrope in a sentence, and Tiro
 * Devanagari Hindi beside Cormorant Garamond in a headline.
 */
export const webScriptFallback = {
  sans: "hindi",
  display: "devanagari",
} as const satisfies Partial<Record<keyof typeof webFontVariables, keyof typeof webFontVariables>>;

/**
 * `text-*`: font size with its line height, both in rem (docs/design/dusk.md §2). From `xl` up they are Cormorant
 * Garamond sizes, set tight; it is small for its size, so they run large. Nothing a person reads is under 13; 12 is
 * for tab labels, count badges and the capitals of a small button only.
 */
export const fontSize = {
  "2xs": ["0.75rem", { lineHeight: "1rem" }], // 12 · tab labels, count badges, small buttons
  xs: ["0.8125rem", { lineHeight: "1.25rem" }], // 13 · small text, labels, buttons
  sm: ["0.875rem", { lineHeight: "1.3125rem" }], // 14 · labels, menus, secondary text
  md: ["0.9375rem", { lineHeight: "1.4375rem" }], // 15 · body in the app
  base: ["1rem", { lineHeight: "1.5625rem" }], // 16 · body, what is typed in a field
  lg: ["1.0625rem", { lineHeight: "1.6875rem" }], // 17 · lead paragraph
  xl: ["1.375rem", { lineHeight: "1.5625rem" }], // 22 · display: the smallest name in a list
  "2xl": ["1.625rem", { lineHeight: "1.75rem" }], // 26 · display: card title
  "3xl": ["1.875rem", { lineHeight: "2rem" }], // 30 · display: section heading (phone)
  "4xl": ["2.25rem", { lineHeight: "2.375rem" }], // 36 · display: section heading (desk)
  "5xl": ["2.625rem", { lineHeight: "2.75rem" }], // 42 · display: screen title (phone)
  "5.5xl": ["3.125rem", { lineHeight: "3.125rem" }], // 50 · display: openings (phone)
  "6xl": ["3.75rem", { lineHeight: "3.75rem" }], // 60 · display: screen title (desk)
  "6.5xl": ["4.75rem", { lineHeight: "4.5rem" }], // 76 · display: openings, the largest figure
  "7xl": ["6rem", { lineHeight: "5.75rem" }], // 96 · display: website hero
  "8xl": ["9rem", { lineHeight: "8.25rem" }], // 144 · display: the website's one brand line
} as const;

export const fontWeight = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
} as const;

/**
 * `tracking-wordmark` for the website's wordmark and `tracking-company` for the "Management" after it,
 * `tracking-button` for a button's capitals (Tailwind's own steps stay available).
 */
export const letterSpacing = {
  wordmark: "0.06em",
  company: "0.3em",
  button: "0.1em",
} as const;
