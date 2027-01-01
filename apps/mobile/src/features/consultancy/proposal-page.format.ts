import {
  clientAmount,
  figureText,
  formatAmount,
  formatNearDay,
  type BookingMilestoneClientView,
  type HotelProposalClientView,
  type HotelProposalLineClientView,
  type Money,
} from "@ampm/core";
import type { FactListItem, PricePart } from "@ampm/ui";

import { proposalBadge } from "./consultancy.format";
import { isExpiredForDecision } from "./proposal.format";

export const amountText = (money: Money): string =>
  formatAmount(clientAmount(money.minor, money.currency));

/** A day staff picked in a form, read as written whatever the time zone: "20 November". */
export const byDay = (iso: string, now: Date): string =>
  formatNearDay(iso, now, { day: "written" });

/**
 * What stands beside a version's name: how long the hotel holds an open one's price, else what became of it.
 *
 * @example
 * heldLine(proposal, now); // "Price held until 20 January"
 */
export function heldLine(proposal: HotelProposalClientView, now: Date): string {
  if (proposal.status !== "shared" || !proposal.validUntil)
    return proposalBadge[proposal.status].label;
  const day = byDay(proposal.validUntil, now);
  return isExpiredForDecision(proposal, now)
    ? `The price was held until ${day}`
    : `Price held until ${day}`;
}

/** What a line costs each, under its name: "80 × ₹58,500"; nothing for a single thing. */
export function lineUnits(line: HotelProposalLineClientView): string | null {
  if (line.quantity === 1) return null;
  return `${figureText(line.quantity)} × ${amountText(line.unitAmount)}`;
}

export type Lines = readonly HotelProposalLineClientView[];

/** What some of a proposal's lines come to together, in minor units. */
export function totalOf(lines: Lines): number {
  return lines.reduce((sum, line) => sum + line.totalAmount.minor, 0);
}

const isExtra = ({ itemType }: HotelProposalLineClientView): boolean =>
  itemType === "tax" || itemType === "service_charge";

/** Whether the total has the taxes and the service in it, as far as its own lines say. Null for a bare total. */
export function taxNote(lines: Lines): string | null {
  if (lines.length === 0) return null;
  const hasTax = lines.some((line) => line.itemType === "tax");
  const hasService = lines.some((line) => line.itemType === "service_charge");
  if (hasTax) return hasService ? "With taxes and service" : "With taxes";
  return hasService ? "With service, before taxes" : "Before taxes";
}

/**
 * Under the total: what is in it, and what it comes to without.
 *
 * @example
 * priceNote(proposal); // "With taxes and service. Before them, it’s ₹79,42,000."
 */
export function priceNote({
  lines,
  clientTotal,
}: Pick<HotelProposalClientView, "lines" | "clientTotal">): string | null {
  const note = taxNote(lines);
  if (!note) return null;
  const rest = lines.filter((line) => !isExtra(line));
  const isWorkedOut = totalOf(lines) === clientTotal.minor && rest.length > 0;
  if (!isWorkedOut || !lines.some((line) => line.itemType === "tax")) return `${note}.`;
  const before = amountText({ minor: totalOf(rest), currency: clientTotal.currency });
  return `${note}. Before them, it’s ${before}.`;
}

/** Each line as a part of the price, for the bar and what stands under it. */
export const priceParts = (lines: Lines): readonly PricePart[] =>
  lines.map((line) => ({
    key: line.id,
    label: line.description,
    detail: lineUnits(line) ?? undefined,
    amount: clientAmount(line.totalAmount.minor, line.totalAmount.currency),
  }));

/** The advance still to be paid for a booking, when AMPM has set one. */
export function depositDue(
  milestones: readonly BookingMilestoneClientView[],
): BookingMilestoneClientView | undefined {
  return milestones.find(
    ({ milestoneType, status }) =>
      milestoneType === "advance_paid" && status !== "done" && status !== "cancelled",
  );
}

/**
 * "If you say yes" in a sentence or two: what AMPM does, and the deposit when one is set. `stillNeeded` is
 * whoever has to say yes too before that.
 */
export function ifYouSayYes(
  deposit: BookingMilestoneClientView | undefined,
  now: Date,
  stillNeeded: string | null = null,
): string {
  const booking = stillNeeded
    ? `Once ${stillNeeded} says yes too, we book it with the hotel on these terms.`
    : "We book it with the hotel on these terms.";
  if (!deposit) return `${booking} Each step after that shows here.`;
  const amount = deposit.amount ? `, ${amountText(deposit.amount)},` : "";
  const due = deposit.dueAt ? ` by ${byDay(deposit.dueAt, now)}` : "";
  return `${booking} You pay the deposit${amount}${due}.`;
}

/** Who answered: "You", unless it was somebody else of the wedding's family. */
export interface AnswerGiven {
  readonly answeredBy: string;
  readonly recordedFor: string | null;
}

/**
 * What was answered and when; null while nothing was.
 *
 * @example
 * answerLine(proposal, now, { answeredBy: "Kabir", recordedFor: null }); // "Kabir said yes on 5 November. We’re booking it."
 */
export function answerLine(
  proposal: HotelProposalClientView,
  now: Date,
  { answeredBy: who, recordedFor }: AnswerGiven = { answeredBy: "You", recordedFor: null },
): string | null {
  const on = proposal.decidedAt ? ` on ${formatNearDay(proposal.decidedAt, now)}` : "";
  const byHand = recordedFor ? ` AMPM wrote it down for ${recordedFor}.` : "";
  if (proposal.status === "accepted") return `${who} said yes${on}. We’re booking it.${byHand}`;
  if (proposal.status === "declined") return `${who} said no${on}.${byHand}`;
  if (proposal.status === "revision_requested")
    return `${who} asked for changes${on}. We’ll send a new version.${byHand}`;
  return null;
}

/** While somebody else must say yes too, nothing is booked until they do. */
const waitRow = (stillNeeded: string): FactListItem => ({
  key: "both",
  label: "Now",
  title: `We wait for ${stillNeeded}`,
  detail: "You both need to say yes",
});

const depositRow = ({ dueAt, amount }: BookingMilestoneClientView, now: Date): FactListItem => ({
  key: "deposit",
  label: dueAt ? `By ${byDay(dueAt, now)}` : "Next",
  title: amount ? `You pay the deposit, ${amountText(amount)}` : "You pay the deposit",
});

const AFTER_YES: readonly FactListItem[] = [
  {
    key: "then",
    label: "Then",
    title: "You follow each step here",
    detail: "The contract, the payments and any visits show on this enquiry",
  },
  {
    key: "after",
    label: "After that",
    title: "Your answer stands",
    detail: "You can’t change it here, so ask for changes first if something isn’t right",
  },
];

/**
 * What saying yes sets going, for the page before it: only what AMPM has written down. `stillNeeded` is
 * whoever has to say yes too first.
 */
export function acceptRows(
  rooms: number | null,
  deposit: BookingMilestoneClientView | undefined,
  now: Date,
  stillNeeded: string | null = null,
): readonly FactListItem[] {
  return [
    ...(stillNeeded ? [waitRow(stillNeeded)] : []),
    {
      key: "now",
      label: stillNeeded ? "Next" : "Now",
      title: "AMPM books it with the hotel",
      detail: rooms ? `${figureText(rooms)} rooms, on these terms` : "On these terms",
    },
    ...(deposit ? [depositRow(deposit, now)] : []),
    ...AFTER_YES,
  ];
}
