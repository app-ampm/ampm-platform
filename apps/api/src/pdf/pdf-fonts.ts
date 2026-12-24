import { readFileSync } from "node:fs";

/** Beside the source and beside the build alike, as `package.json` is for the health check. */
const FOLDER = new URL("../../assets/fonts/", import.meta.url);

const FILES = {
  body: "Manrope_400Regular.ttf",
  bold: "Manrope_700Bold.ttf",
  display: "RozhaOne_400Regular.ttf",
} as const;

export type PdfFont = keyof typeof FILES;

/** The faces a sheet registers, read once: they never change while the API runs. */
export const PDF_FONTS: readonly (readonly [PdfFont, Buffer])[] = [
  ["body", readFileSync(new URL(FILES.body, FOLDER))],
  ["bold", readFileSync(new URL(FILES.bold, FOLDER))],
  ["display", readFileSync(new URL(FILES.display, FOLDER))],
];

const DEVANAGARI = /\p{Script=Devanagari}/u;

/**
 * The face that can print this text. Manrope has no Devanagari, so a name or a title that holds any is set in Rozha
 * One, as the apps do.
 *
 * @example
 * fontFor("मेहंदी", "body"); // "display"
 */
export const fontFor = (text: string, wanted: PdfFont): PdfFont =>
  DEVANAGARI.test(text) ? "display" : wanted;
