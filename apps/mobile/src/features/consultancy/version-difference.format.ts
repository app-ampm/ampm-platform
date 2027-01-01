import {
  capitalised,
  countWord,
  figureText,
  type HotelProposalClientView,
  type HotelProposalLineClientView,
  type HotelRateItemType,
  type Money,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";

import { amountText, byDay, totalOf, type Lines } from "./proposal-page.format";

const GROUP: Readonly<Record<HotelRateItemType, string>> = {
  room_rate: "Rooms",
  venue_rental: "Venues",
  per_plate_veg: "Food",
  per_plate_non_veg: "Food",
  wedding_package: "Package",
  beverage_package: "Drinks",
  service_charge: "Service charge",
  tax: "Taxes",
  other: "Extras",
};

const namesOf = (lines: Lines): string => lines.map((line) => line.description).join(", ");

interface GroupChange {
  readonly label: string;
  readonly now: Lines;
  readonly before: Lines;
}

/** Why one line costs more or less than it did: how many there are, or what each costs. */
function lineChange(
  now: HotelProposalLineClientView,
  before: HotelProposalLineClientView,
): string | undefined {
  if (now.quantity !== before.quantity)
    return `${figureText(now.quantity)} instead of ${figureText(before.quantity)}`;
  if (now.quantity === 1 || now.unitAmount.minor === before.unitAmount.minor) return undefined;
  return `${amountText(now.unitAmount)} each instead of ${amountText(before.unitAmount)}`;
}

const differenceText = (minor: number, currency: Money["currency"]): string =>
  `${amountText({ minor: Math.abs(minor), currency })} ${minor < 0 ? "less" : "more"}`;

/** One group's row: added, taken out, or how much more or less it costs; null when it costs the same. */
function groupChange({ label, now, before }: GroupChange): FactRow | null {
  if (before.length === 0) return { key: label, label, value: "Added", detail: namesOf(now) };
  if (now.length === 0) return { key: label, label, value: "Taken out", detail: namesOf(before) };
  const difference = totalOf(now) - totalOf(before);
  if (difference === 0) return null;
  const [first, ...others] = now;
  const [old, ...olds] = before;
  const isOne = first && old && others.length === 0 && olds.length === 0;
  const currency = first?.totalAmount.currency ?? "INR";
  return {
    key: label,
    label,
    value: differenceText(difference, currency),
    detail: isOne ? lineChange(first, old) : undefined,
  };
}

const DAY_MS = 86_400_000;

type Held = Pick<HotelProposalClientView, "validUntil">;

/** How many days longer a version is held than another; 0 where either has no last day. */
const daysLonger = (now: Held, before: Held): number =>
  now.validUntil && before.validUntil
    ? Math.round((Date.parse(now.validUntil) - Date.parse(before.validUntil)) / DAY_MS)
    : 0;

const moreDays = (days: number): string => `${countWord(days)} more ${days === 1 ? "day" : "days"}`;

/** How much longer the new version stands than the one before it. */
function holdChange(
  now: HotelProposalClientView,
  before: HotelProposalClientView,
  today: Date,
): FactRow | null {
  const days = daysLonger(now, before);
  if (now.status !== "shared" || !now.validUntil || days <= 0) return null;
  return {
    key: "hold",
    label: "Time to decide",
    value: capitalised(moreDays(days)),
    detail: `Until ${byDay(now.validUntil, today)}`,
  };
}

/**
 * What a version changed from the one before it, a row for each part of the price that moved and one for
 * a longer hold. Client amounts only.
 *
 * @example
 * proposalChanges(second, first, now)[0]; // { label: "Rooms", value: "₹4,80,000 less", … }
 */
export function proposalChanges(
  now: HotelProposalClientView,
  before: HotelProposalClientView,
  today: Date,
): readonly FactRow[] {
  const labels = new Set([...now.lines, ...before.lines].map((line) => GROUP[line.itemType]));
  const inGroup = (lines: Lines, label: string): Lines =>
    lines.filter((line) => GROUP[line.itemType] === label);
  const groups = [...labels].map((label) =>
    groupChange({ label, now: inGroup(now.lines, label), before: inGroup(before.lines, label) }),
  );
  return [...groups, holdChange(now, before, today)].filter((row) => row !== null);
}

const priceGap = (now: HotelProposalClientView, before: HotelProposalClientView): number =>
  now.clientTotal.minor - before.clientTotal.minor;

/**
 * What heads those rows.
 *
 * @example
 * changesTitle(second, first); // "₹6,23,040 less than version 1"
 */
export function changesTitle(
  now: HotelProposalClientView,
  before: HotelProposalClientView,
): string {
  const gap = priceGap(now, before);
  if (gap === 0) return `What changed since version ${before.versionNumber}`;
  return `${differenceText(gap, now.clientTotal.currency)} than version ${before.versionNumber}`;
}

/**
 * On a replaced version, what the one in its place does better or worse.
 *
 * @example
 * replacedLine(first, second); // "It’s ₹6,23,040 less, and the price is held for five more days."
 */
export function replacedLine(
  old: HotelProposalClientView,
  current: HotelProposalClientView,
): string {
  const gap = priceGap(current, old);
  const days = current.status === "shared" ? daysLonger(current, old) : 0;
  const price = gap === 0 ? null : `It’s ${differenceText(gap, current.clientTotal.currency)}`;
  const hold = days > 0 ? `the price is held for ${moreDays(days)}` : null;
  if (price && hold) return `${price}, and ${hold}.`;
  if (price) return `${price}. We keep this one so you can look back at it.`;
  return hold ? `${capitalised(hold)}.` : "We keep this one so you can look back at it.";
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
