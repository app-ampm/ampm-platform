import {
  capitalised,
  clientAmount,
  countWord,
  figureText,
  formatAmount,
  formatDay,
  formatShortDay,
  type BookingMilestoneClientView,
  type HotelProposalClientView,
  type HotelProposalLineClientView,
  type HotelRateItemType,
  type Money,
} from "@ampm/core";
import type { FactListItem } from "@ampm/ui";

import { proposalBadge, type Badge } from "./consultancy.format";
import { isExpiredForDecision } from "./proposal.format";

const amountText = (money: Money): string =>
  formatAmount(clientAmount(money.minor, money.currency));

/** A day staff picked in a form, read as written whatever the time zone: "20 Nov". */
const byDay = (iso: string, now: Date): string => formatShortDay(iso, now, { day: "written" });

/**
 * The chip on a version: how long an open one stands, else what became of it. At a desk (`isWide`) the day
 * is gold; on a phone, where the gold button is right under it, it is quiet.
 */
export function proposalChip(proposal: HotelProposalClientView, now: Date, isWide = false): Badge {
  if (proposal.status !== "shared" || !proposal.validUntil) return proposalBadge[proposal.status];
  if (isExpiredForDecision(proposal, now)) return { label: "Expired", tone: "neutral" };
  const day = byDay(proposal.validUntil, now);
  return isWide
    ? { label: `Until ${day}`, tone: "danger" }
    : { label: `Valid to ${day}`, tone: "neutral" };
}

/** What a line costs each, under its name: "80 × ₹58,500"; nothing for a single thing. */
export function lineUnits(line: HotelProposalLineClientView): string | null {
  if (line.quantity === 1) return null;
  return `${figureText(line.quantity)} × ${amountText(line.unitAmount)}`;
}

/** Whether the total has the taxes in it, as far as its own lines say. Null for a bare total. */
export function taxNote(lines: readonly HotelProposalLineClientView[]): string | null {
  if (lines.length === 0) return null;
  return lines.some((line) => line.itemType === "tax") ? "With taxes" : "Before taxes";
}

/** The bar's colours in the lines' order; every line after the third shares the last one. */
const SHARE_FILLS = [
  "bg-highlight-deep",
  "bg-brand",
  // The night card's own edge, which paper has no name for.
  "on-night bg-track",
  "bg-field-edge",
] as const;

export interface LineShare {
  readonly line: HotelProposalLineClientView;
  readonly fill: (typeof SHARE_FILLS)[number];
}

/** Each line with the colour that stands for it in the split of the total. */
export function lineShares(lines: readonly HotelProposalLineClientView[]): readonly LineShare[] {
  return lines.map((line, index) => ({
    line,
    fill: SHARE_FILLS[Math.min(index, SHARE_FILLS.length - 1)] ?? "bg-field-edge",
  }));
}

const GROUP: Readonly<Record<HotelRateItemType, string>> = {
  room_rate: "Rooms",
  venue_rental: "Venues",
  per_plate_veg: "Food",
  per_plate_non_veg: "Food",
  wedding_package: "Package",
  beverage_package: "Drinks",
  service_charge: "Service",
  tax: "Taxes",
  other: "Extras",
};

type Lines = readonly HotelProposalLineClientView[];

const totalOf = (lines: Lines): number =>
  lines.reduce((sum, line) => sum + line.totalAmount.minor, 0);

const namesOf = (lines: Lines): string => lines.map((line) => line.description).join(", ");

interface GroupChange {
  readonly label: string;
  readonly now: Lines;
  readonly before: Lines;
}

/** One group's row: added, taken out, or how much more or less it costs; null when it costs the same. */
function groupChange({ label, now, before }: GroupChange, version: number): FactListItem | null {
  if (before.length === 0) return { key: label, label, title: "Added", detail: namesOf(now) };
  if (now.length === 0) return { key: label, label, title: "Taken out", detail: namesOf(before) };
  const difference = totalOf(now) - totalOf(before);
  if (difference === 0) return null;
  const [first, ...others] = now;
  const [old, ...olds] = before;
  const isOne = first && old && others.length === 0 && olds.length === 0;
  const currency = first?.totalAmount.currency ?? "INR";
  return {
    key: label,
    label,
    title: `${amountText({ minor: Math.abs(difference), currency })} ${difference < 0 ? "less" : "more"} than version ${version}`,
    detail:
      isOne && first.quantity !== old.quantity
        ? `${figureText(first.quantity)} instead of ${figureText(old.quantity)}`
        : undefined,
  };
}

const DAY_MS = 86_400_000;

/** How much longer the new version stands than the one before it. */
function holdChange(
  now: HotelProposalClientView,
  before: HotelProposalClientView,
): FactListItem | null {
  if (now.status !== "shared" || !now.validUntil || !before.validUntil) return null;
  const days = Math.round((Date.parse(now.validUntil) - Date.parse(before.validUntil)) / DAY_MS);
  if (days <= 0) return null;
  return {
    key: "hold",
    label: "Hold",
    title: `${capitalised(countWord(days))} more ${days === 1 ? "day" : "days"} to decide`,
    detail: `Until ${formatDay(now.validUntil, { day: "written" })}`,
  };
}

/**
 * What a version changed from the one before it, a row for each part of the price that moved and one for
 * a longer hold. Client amounts only.
 *
 * @example
 * proposalChanges(second, first)[0]; // { label: "Rooms", title: "₹2,92,500 less than version 1", … }
 */
export function proposalChanges(
  now: HotelProposalClientView,
  before: HotelProposalClientView,
): readonly FactListItem[] {
  const labels = new Set([...now.lines, ...before.lines].map((line) => GROUP[line.itemType]));
  const inGroup = (lines: Lines, label: string): Lines =>
    lines.filter((line) => GROUP[line.itemType] === label);
  const groups = [...labels].map((label) =>
    groupChange(
      { label, now: inGroup(now.lines, label), before: inGroup(before.lines, label) },
      before.versionNumber,
    ),
  );
  return [...groups, holdChange(now, before)].filter((row) => row !== null);
}

/** The version shared before this one, if there was one. */
export function versionBefore(
  proposal: HotelProposalClientView,
  versions: readonly HotelProposalClientView[],
): HotelProposalClientView | undefined {
  return [...versions]
    .filter((version) => version.versionNumber < proposal.versionNumber)
    .sort((a, b) => b.versionNumber - a.versionNumber)[0];
}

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
 * answerLine(proposal, now, { answeredBy: "Kabir", recordedFor: null }); // "Kabir said yes on 5 Nov. We’re booking it."
 */
export function answerLine(
  proposal: HotelProposalClientView,
  now: Date,
  { answeredBy: who, recordedFor }: AnswerGiven = { answeredBy: "You", recordedFor: null },
): string | null {
  const on = proposal.decidedAt ? ` on ${formatShortDay(proposal.decidedAt, now)}` : "";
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
