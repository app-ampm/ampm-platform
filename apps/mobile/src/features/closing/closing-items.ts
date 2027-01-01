import { CLOSING_TITLES, NEVER_LEFT_OUT, type ClosingItem, type ClosingKey } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";
import type { Href } from "expo-router";

import { departuresHref } from "@/features/departures/departures.format";
import { lostPropertyHref } from "@/features/lost-property/lost-property.format";
import { dayWords } from "@/features/requests/requests.format";
import { weddingPaymentsHref, weddingVendorsHref } from "@/features/weddings/weddings.format";

/* What each item of a wedding's closing list says (AClosing, TW-45, D-427). Pure words, no fetching. */

/** Who usually settles it. */
const WHOSE: Readonly<Record<ClosingKey, string>> = {
  departures: "Hospitality",
  lost_and_found: "Hospitality",
  vendors_finished: "Vendor Coordinator",
  vendors_paid: "Finance",
  last_invoice: "Finance",
  final_account: "Finance",
  photos_delivered: "Project Manager",
  feedback_asked: "Project Manager",
};

/** What is said of an item that nobody has ticked while nothing of it is open. */
const TO_TICK: Readonly<Partial<Record<ClosingKey, string>>> = {
  photos_delivered: "Tick it once they have them",
  feedback_asked: "Tick it once somebody has asked them",
};

/** The page an item is settled on; none for the account, which is on this one, or for what no page knows. */
const PLACES: Readonly<Partial<Record<ClosingKey, (projectId: string) => Href>>> = {
  departures: departuresHref,
  lost_and_found: lostPropertyHref,
  vendors_finished: weddingVendorsHref,
  vendors_paid: weddingPaymentsHref,
  last_invoice: weddingPaymentsHref,
};

export const placeOf = (key: ClosingKey) => PLACES[key];
export const closingTitle = (key: ClosingKey): string => CLOSING_TITLES[key];

/** Whether its box is ticked: a tick whose records changed since is not one any more. */
export const isTicked = ({ isTicked: isSet, open }: ClosingItem): boolean => isSet && open === null;

/** Whether the reader may ask to close without it: it is theirs, it is open, and nobody has asked or said yes. */
export function canAskFor(item: ClosingItem, canSettle: boolean): boolean {
  const standing = item.exception?.status;
  const isAnswered = standing === "asked" || standing === "allowed";
  return canSettle && item.key !== NEVER_LEFT_OUT && !isTicked(item) && !isAnswered;
}

/**
 * Under an item's name: what of it is still open, or who ticked it and when.
 *
 * @example
 * itemLine(item, now); // "Meera and Rohan Kapoor haven’t left yet"
 */
export function itemLine(item: ClosingItem, now: Date): string {
  const { key, isTicked: isSet, tickedBy, tickedAt, open } = item;
  if (open !== null) return isSet ? `${open}. It was ticked before that.` : open;
  if (!isSet) return TO_TICK[key] ?? `Nothing is open. ${WHOSE[key]} can tick it.`;
  return [tickedBy ?? "The team", tickedAt && dayWords(tickedAt, now)].filter(Boolean).join(", ");
}

/** Whether an item waits for the Super Admins, or stays open with their leave; null for every other. */
export function itemMark({
  exception,
}: Pick<ClosingItem, "exception">): { readonly label: string; readonly tone: StatusTone } | null {
  if (exception?.status === "asked") return { label: "Waits for an answer", tone: "danger" };
  return exception?.status === "allowed" ? { label: "Stays open", tone: "info" } : null;
}

const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/**
 * What was asked about closing without an item, and what came of it; none while nobody asked.
 *
 * @example
 * leaveLines(item); // ["Hanna asks to leave it open: Nobody has claimed it.", "Instead: The hotel keeps it."]
 */
export function leaveLines({ exception }: Pick<ClosingItem, "exception">): readonly string[] {
  if (!exception) return [];
  const { status, reason, cover, answer, answeredBy, askedBy } = exception;
  const instead = `Instead: ${sentence(cover)}`;
  if (status === "asked") {
    return [`${askedBy ?? "Somebody"} asks to leave it open: ${sentence(reason)}`, instead];
  }
  const who = answeredBy ?? "A Super Admin";
  if (status === "allowed")
    return [`${who} lets it stay open: ${sentence(answer ?? reason)}`, instead];
  if (status === "refused") return [`${who} says it has to be settled: ${sentence(answer ?? "")}`];
  // Taken back, or something is open that nobody asked about, or the wedding was opened again.
  return ["It could stay open, and can’t any more. Settle it, or ask again."];
}
