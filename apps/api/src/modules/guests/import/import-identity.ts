/*
 * Numbers of papers in a family's list (AC-35.4, A-8). AMPM never takes an Aadhaar number, and takes no other paper's
 * number from a list, so a column of them is dropped as the file is read and one inside a remark is taken out of it.
 */

/** A header, in its plain words, that says a paper's number. */
const PAPER_HEADER = new RegExp(
  [
    String.raw`\ba+d+h+a+r+\b|आधार|\buid(?:ai)?\b`,
    String.raw`\bpassport\b|\bvisa\b|\bvoter\b|\blicen[cs]e\b|\bidentity\b`,
    String.raw`\bpan(?: (?:no|number|card).*)?$|\bdl(?: (?:no|number))?$`,
    String.raw`\bid (?:no|number|proof|card|type|doc|document)s?\b|\b(?:govt|government|photo) id\b`,
  ].join("|"),
);
const EMAIL_HEADER = /mail/;

const MULTIPLY = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
] as const;
const PERMUTE = [1, 5, 7, 6, 2, 8, 3, 0, 9, 4] as const;

/** A digit as it counts at its place from the right: moved once more for each place, over and over. */
function moved(digit: number, times: number): number {
  let now = digit;
  for (let time = 0; time < times % 8; time++) now = PERMUTE[now] ?? 0;
  return now;
}

/** Whether twelve digits are an Aadhaar number by its own check digit (Verhoeff). */
function isAadhaar(digits: string): boolean {
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  const sum = [...digits]
    .reverse()
    .reduce((now, digit, at) => MULTIPLY[now]?.[moved(Number(digit), at)] ?? 0, 0);
  return sum === 0;
}

const AADHAAR_LIKE = /(?<!\d)\d{4}([ -]?)\d{4}\1\d{4}(?!\d)/g;
/** An Indian mobile with its country code has twelve digits too. */
const MOBILE = /^91[6-9]/;
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/i;
const PASSPORT = /^[A-Z]\d{7}$/i;

const isPaper = (text: string): boolean => {
  const digits = text.replace(/[\s-]/g, "");
  return isAadhaar(digits) || PAN.test(digits) || PASSPORT.test(digits);
};

/**
 * Whether a column holds the numbers of papers: its header (`plainHeader`) says so, or most of what is in it reads as
 * one.
 *
 * @example
 * isIdentityColumn("aadhar no", []); // true
 */
export function isIdentityColumn(header: string, cells: readonly string[]): boolean {
  if (PAPER_HEADER.test(header) && !EMAIL_HEADER.test(header)) return true;
  const papers = cells.filter(isPaper);
  // Every tenth mobile written with its 91 passes the check digit by chance, never most of them.
  return papers.length > 1 && papers.length * 2 > cells.length;
}

export const LEFT_OUT = "(ID number left out)";

/**
 * A text without an Aadhaar number somebody wrote into it.
 *
 * @example
 * withoutAadhaar("Aadhaar 2345 6789 0124, veg"); // "Aadhaar (ID number left out), veg"
 */
export function withoutAadhaar(text: string): string {
  return text.replace(AADHAAR_LIKE, (found) => {
    const digits = found.replace(/[ -]/g, "");
    return isAadhaar(digits) && !MOBILE.test(digits) ? LEFT_OUT : found;
  });
}
