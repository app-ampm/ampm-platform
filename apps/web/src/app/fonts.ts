import { Gilda_Display, Manrope, Noto_Sans_Devanagari, Rozha_One } from "next/font/google";

/*
 * Festival Night's three typefaces (packages/tokens/src/typography.ts), and one to read Hindi in, self-hosted by
 * next/font at build time, so the site makes no request to Google and the CSP's `font-src 'self'` holds. Each loader
 * declares the CSS variable the tokens' web preset points its families at (`webFontVariables`);
 * next/font only accepts literal options, so the names are spelled out here and fonts.test.ts checks
 * them against the tokens. Manrope is a variable font: every weight from 200 to 800 comes in one file.
 */
const display = Rozha_One({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const quote = Gilda_Display({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-quote",
});

const sans = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

// The greeting's face with Devanagari in it: on the site only the guests' pages show some (the language switch).
const devanagari = Rozha_One({
  weight: "400",
  subsets: ["devanagari", "latin"],
  display: "swap",
  preload: false,
  variable: "--font-devanagari",
});

// Manrope draws no Devanagari. Only the guest pages are read in Hindi (D-371), so nothing fetches this before a page
// shows some.
const hindi = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
  variable: "--font-hindi",
});

/** The classes that declare the five variables; the root layout puts them on <html>. */
export const fontVariables = [
  display.variable,
  quote.variable,
  sans.variable,
  devanagari.variable,
  hindi.variable,
].join(" ");
