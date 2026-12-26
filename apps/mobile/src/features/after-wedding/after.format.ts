import { capitalised, countWord, formatDay, listInWords, type ClientWeddingView } from "@ampm/core";

/* The words of a wedding that is over, as its own family reads them (CP-40, CP-41, D-428). No fetching, no rendering. */

const DAY_MS = 86_400_000;

const counted = (count: number, one: string): string =>
  `${countWord(count)} ${one}${count === 1 ? "" : "s"}`;

/**
 * What it was, in a sentence. How many functions it had is left out until it is known.
 *
 * @example
 * whatItWas({ dateFrom: "2027-02-12", dateTo: "2027-02-14" }, 4); // "Three days and four functions."
 */
export function whatItWas(
  { dateFrom, dateTo }: Pick<ClientWeddingView, "dateFrom" | "dateTo">,
  functions: number | undefined,
): string {
  const days = Math.round((Date.parse(dateTo) - Date.parse(dateFrom)) / DAY_MS) + 1;
  const parts = [counted(days, "day"), ...(functions ? [counted(functions, "function")] : [])];
  return capitalised(`${listInWords(parts)}.`);
}

/**
 * Until when it stays theirs to read: known once AMPM has closed it.
 *
 * @example
 * howLongItStays("2027-05-14"); // "Everything from it stays here until 14 May 2027."
 */
export const howLongItStays = (readUntil: string | null): string =>
  readUntil
    ? `Everything from it stays here until ${formatDay(readUntil)}.`
    : "Everything from it stays here.";

/** Where a wedding is that they can't open any more. */
export const whereItWent = (readUntil: string): string =>
  `You could open your wedding here until ${formatDay(readUntil)}. AMPM still has all of it, so ask us for anything you need.`;

/** What comes after that day, under everything else. */
export const afterThatDay = (readUntil: string): string =>
  `After ${formatDay(readUntil)} you can’t open your wedding here any more, so download what you want to keep before then.`;
