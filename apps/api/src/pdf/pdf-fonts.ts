import { readFileSync } from "node:fs";

/** Beside the source and beside the build alike, as `package.json` is for the health check. */
const FOLDER = new URL("../../assets/fonts/", import.meta.url);

const FILES = {
  body: "Manrope_400Regular.ttf",
  bold: "Manrope_700Bold.ttf",
  display: "CormorantGaramond_500Medium.ttf",
  hindi: "TiroDevanagariHindi_400Regular.ttf",
} as const;

export type PdfFont = keyof typeof FILES;

/** The faces a sheet registers, read once: they never change while the API runs. */
export const PDF_FONTS: readonly (readonly [PdfFont, Buffer])[] = [
  ["body", readFileSync(new URL(FILES.body, FOLDER))],
  ["bold", readFileSync(new URL(FILES.bold, FOLDER))],
  ["display", readFileSync(new URL(FILES.display, FOLDER))],
  ["hindi", readFileSync(new URL(FILES.hindi, FOLDER))],
];

const DEVANAGARI = /\p{Script=Devanagari}/u;

/**
 * The face that can print this text. Neither Manrope nor Cormorant Garamond has Devanagari, so a name or a title that
 * holds any is set in Tiro Devanagari Hindi, as the apps do.
 *
 * @example
 * fontFor("मेहंदी", "body"); // "hindi"
 */
export const fontFor = (text: string, wanted: PdfFont): PdfFont =>
  DEVANAGARI.test(text) ? "hindi" : wanted;
