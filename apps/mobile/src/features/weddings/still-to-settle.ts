import { capitalised, countWord, listInWords, type WeddingProjectStaffView } from "@ampm/core";

type Settled = Pick<
  WeddingProjectStaffView,
  "status" | "datesTentative" | "destination" | "primaryHotel" | "guestEstimate"
>;

export interface StillToSettle {
  /** "Three things are still to settle". */
  readonly title: string;
  /** "The dates, the hotel and how many guests." */
  readonly what: string;
  /** The button that opens the form for it. */
  readonly action: string;
}

/**
 * What a wedding that is being set up still needs before it can be planned: fixed dates, a place, a hotel
 * and a guest number. Null once it has them all, or once it is past setting up.
 *
 * @example
 * stillToSettle(wedding)?.what; // "The dates and the hotel."
 */
export function stillToSettle(wedding: Settled): StillToSettle | null {
  if (wedding.status !== "setup") return null;
  const open = [
    wedding.datesTentative ? "the dates" : null,
    wedding.destination ? null : "the place",
    wedding.primaryHotel ? null : "the hotel",
    wedding.guestEstimate === null ? "how many guests" : null,
  ].filter((what) => what !== null);
  if (open.length === 0) return null;
  const things = open.length === 1 ? "thing is" : "things are";
  return {
    title: `${capitalised(countWord(open.length))} ${things} still to settle`,
    what: `${capitalised(listInWords(open))}.`,
    action: open.length === 1 ? "Fill it in" : "Fill them in",
  };
}
