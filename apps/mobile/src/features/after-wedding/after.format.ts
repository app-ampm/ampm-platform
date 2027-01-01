import { formatDay, type ClientWeddingView } from "@ampm/core";

import { weddingSubtitle } from "@/features/own-weddings/own-wedding.format";

/* The words of a wedding that is over, as its own family reads them (CP-40, CP-41, D-428). No fetching, no rendering. */

/**
 * Under "You did it": when and where it was, while AMPM is still closing it.
 *
 * @example
 * whenItWas(wedding); // "Raj Niwas Palace, 12 to 14 February 2027. Everything from it stays here."
 */
export const whenItWas = (wedding: ClientWeddingView): string =>
  `${weddingSubtitle(wedding)} Everything from it stays here.`;

/** Under "Your wedding is finished": the day AMPM closed it. */
export const closedLine = (closedOn: string | null): string =>
  closedOn ? `AMPM closed it on ${formatDay(closedOn)}.` : "AMPM has closed it.";

/** Where a wedding is that they can't open any more. */
export const whereItWent = (readUntil: string): string =>
  `You could open your wedding here until ${formatDay(readUntil)}. AMPM still has all of it, so ask us for anything you need.`;

/** The ivory card of a closed one, with the year, as it is months ahead: "You can read everything until 1 June 2027". */
export const untilTitle = (readUntil: string): string =>
  `You can read everything until ${formatDay(readUntil)}`;

/** What comes after that day, in the card. */
export const AFTER_THAT_DAY =
  "After that you can’t open your wedding here any more, so download what you want to keep. AMPM still has all of it.";
