import { capitalised, countWord, listInWords, type WeddingProjectStaffView } from "@ampm/core";

type Settled = Pick<
  WeddingProjectStaffView,
  "status" | "datesTentative" | "destination" | "primaryHotel" | "guestEstimate"
>;

export interface StillToSettle {
  /** "Three things are still to settle". */
  readonly title: string;
  /** "The dates, how many guests and the hotel." */
  readonly what: string;
  /** The button that opens the form, which holds all of it but the hotel; null when that is all. */
  readonly fillIn: string | null;
  /** Whether a hotel is to be chosen, which is done on the wedding's Hotels tab. */
  readonly needsHotel: boolean;
}

/** What the form fills in, as the sentence says it and as the button does. */
function openInForm(wedding: Settled): readonly { what: string; start: string }[] {
  return [
    wedding.datesTentative ? { what: "the dates", start: "Start with the dates" } : null,
    wedding.destination ? null : { what: "the place", start: "Start with the place" },
    wedding.guestEstimate === null
      ? { what: "how many guests", start: "Start with the guests" }
      : null,
  ].filter((each) => each !== null);
}

/**
 * What a wedding that is being set up still needs before it can be planned: fixed dates, a place, a guest
 * number and a hotel. Null once it has them all, or once it is past setting up.
 *
 * @example
 * stillToSettle(wedding)?.what; // "The dates and the hotel."
 */
export function stillToSettle(wedding: Settled): StillToSettle | null {
  if (wedding.status !== "setup") return null;
  const inForm = openInForm(wedding);
  const needsHotel = wedding.primaryHotel === null;
  const open = [...inForm.map(({ what }) => what), ...(needsHotel ? ["the hotel"] : [])];
  if (open.length === 0) return null;
  const isOne = open.length === 1;
  return {
    title: `${capitalised(countWord(open.length))} ${isOne ? "thing is" : "things are"} still to settle`,
    what: `${capitalised(listInWords(open))}.`,
    fillIn: isOne && inForm[0] ? "Fill it in" : (inForm[0]?.start ?? null),
    needsHotel,
  };
}
