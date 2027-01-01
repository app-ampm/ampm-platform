import {
  Cormorant_Garamond,
  Manrope,
  Noto_Sans_Devanagari,
  Tiro_Devanagari_Hindi,
} from "next/font/google";

/*
 * Dusk's typefaces (packages/tokens/src/typography.ts), and one to read Hindi in, self-hosted by
 * next/font at build time, so the site makes no request to Google and the CSP's `font-src 'self'` holds. Each loader
 * declares the CSS variable the tokens' web preset points its families at (`webFontVariables`);
 * next/font only accepts literal options, so the names are spelled out here and fonts.test.ts checks
 * them against the tokens. Manrope is a variable font: every weight from 200 to 800 comes in one file.
 * `latin-ext` is where the rupee sign is drawn, in both faces.
 */
const display = Cormorant_Garamond({
  weight: ["500", "600"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-display",
});

// The "verse" of AMPMverse and the line under the site's name. Fetched only where one of them is shown.
const displayItalic = Cormorant_Garamond({
  weight: "500",
  style: "italic",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-display-italic",
});

const sans = Manrope({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-sans",
});

// Hindi headlines and greetings: Cormorant Garamond draws no Devanagari. Fetched only where some is shown.
const devanagari = Tiro_Devanagari_Hindi({
  weight: "400",
  subsets: ["devanagari"],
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

/** The classes that declare the variables; the root layout puts them on <html>. */
export const fontVariables = [
  display.variable,
  displayItalic.variable,
  sans.variable,
  devanagari.variable,
  hindi.variable,
].join(" ");
