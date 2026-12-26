import { addDays, monthsAfter } from "./calendar";
import { indiaMoment } from "./dates";
import type { ClosingItem, ClosingKey } from "./schemas/closing-list";
import type { WeddingProjectStatus } from "./schemas/wedding-projects";
import { countWord, listInWords } from "./words";

/* What decides whether a wedding can be closed (D-427). The server asks it as it closes, and the page shows the same. */

/** What each item says once it is settled. */
export const CLOSING_TITLES: Readonly<Record<ClosingKey, string>> = {
  departures: "Every guest has left",
  lost_and_found: "What was found is given back",
  vendors_finished: "Every vendor has finished",
  vendors_paid: "Every supplier is paid",
  last_invoice: "The last invoice is sent",
  final_account: "The final account is approved",
  photos_delivered: "The family has its photos and film",
  feedback_asked: "The family was asked how it was",
};

/** What each is called where several are named in a sentence. */
export const CLOSING_NAMES: Readonly<Record<ClosingKey, string>> = {
  departures: "the departures",
  lost_and_found: "the lost property",
  vendors_finished: "the vendors’ work",
  vendors_paid: "the suppliers’ bills",
  last_invoice: "the last invoice",
  final_account: "the final account",
  photos_delivered: "the photos and film",
  feedback_asked: "the family’s feedback",
};

/** The one item nobody can close without (AC-15.5): without it nobody knows what the wedding came to. */
export const NEVER_LEFT_OUT: ClosingKey = "final_account";

/** How many are named before the rest is counted. */
const NAMED = 3;

/** The items whose records are things with a name; the account says for itself what it waits for. */
type NamedKey = Exclude<ClosingKey, "final_account" | "photos_delivered" | "feedback_asked">;

const OPEN: Readonly<Record<NamedKey, (names: string, isOne: boolean) => string>> = {
  departures: (names, isOne) => `${names} ${isOne ? "hasn’t" : "haven’t"} left yet`,
  lost_and_found: (names, isOne) => `${names} ${isOne ? "is" : "are"} still here`,
  vendors_finished: (names, isOne) => `${names} ${isOne ? "hasn’t" : "haven’t"} finished yet`,
  vendors_paid: (names, isOne) => `${names} ${isOne ? "isn’t" : "aren’t"} paid in full`,
  last_invoice: (names, isOne) => `${names} ${isOne ? "has" : "have"} no invoice yet`,
};

/**
 * What is still open of an item, naming the first three.
 *
 * @example
 * closingOpen("departures", ["Meera Kapoor", "Rohan Kapoor"]); // "Meera Kapoor and Rohan Kapoor haven’t left yet"
 * closingOpen("departures", []); // null
 */
export function closingOpen(key: NamedKey, names: readonly string[]): string | null {
  if (names.length === 0) return null;
  const more = names.length - NAMED;
  // One more is as short by its name as counted.
  const shown =
    more > 1 ? [...names.slice(0, NAMED), `${countWord(more)} more`] : names.slice(0, NAMED + 1);
  return OPEN[key](listInWords(shown), names.length === 1);
}

/** Whether an item holds nothing up: ticked while its records agree, or left out with a Super Admin's leave. */
export const isClosingSettled = ({
  isTicked,
  open,
  exception,
}: Pick<ClosingItem, "isTicked" | "open"> & {
  readonly exception: Pick<NonNullable<ClosingItem["exception"]>, "status"> | null;
}): boolean => (isTicked && open === null) || exception?.status === "allowed";

/**
 * Whether a wedding is behind its family: AMPM is closing it, or has closed it.
 *
 * @example
 * isWeddingOver("closure"); // true
 */
export const isWeddingOver = (status: WeddingProjectStatus): boolean =>
  status === "closure" || status === "closed";

/**
 * The last day a family reads its wedding, when it closes on this one.
 *
 * @example
 * lastReadDay("2027-01-31", 3); // "2027-04-30"
 */
export const lastReadDay = (closedOn: string, readMonths: number): string =>
  monthsAfter(closedOn, readMonths);

/**
 * The moment that day is over in India: a family can read its wedding all of that day.
 *
 * @example
 * endOfReading("2027-04-30").toISOString(); // "2027-04-30T18:29:59.999Z"
 */
export const endOfReading = (day: string): Date =>
  new Date(indiaMoment(addDays(day, 1), "00:00").getTime() - 1);
