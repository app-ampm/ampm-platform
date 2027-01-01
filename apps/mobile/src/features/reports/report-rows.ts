import {
  clientAmount,
  formatAmount,
  formatNearDay,
  formatShortDay,
  VEG_DIETS,
  type AnswerReportRow,
  type GuestReportRow,
  type HotelRequestReportRow,
  type ProgressReportRow,
  type VendorPaymentStanding,
  type VendorReportRow,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import {
  staffEnquiryBadge,
  statusWords,
} from "@/features/consultancy-admin/consultancy-admin.format";
import { chosenChip } from "@/features/wedding-vendors/vendor-options.format";

/* What one row of a report says, cell by cell (TW-83, D-342). No React, no fetching. */

export interface RowChip {
  readonly label: string;
  readonly tone: StatusTone;
}

/** "4 open, 1 late", "4 open", or that there is none. */
export function openText(open: number, late: number, none: string): string {
  if (open === 0) return none;
  return late > 0 ? `${open} open, ${late} late` : `${open} open`;
}

/** What is due next on a wedding, its day first so that a long title never hides it: "4 Jan: Book the band". */
export const nextText = ({ next }: ProgressReportRow, now: Date): string =>
  next ? `${formatShortDay(next.day, now)}: ${next.title}` : "Nothing with a day";

/** The same, as it is read out: "4 January: Book the band". */
export const nextWords = ({ next }: ProgressReportRow, now: Date): string =>
  next ? `${formatNearDay(next.day, now)}: ${next.title}` : "nothing with a day";

/** Where one question to a family stands. */
export function answerRowChip({ status, isLate }: AnswerReportRow): RowChip {
  if (status === "approved") return { label: "Approved", tone: "success" };
  if (status === "revision_requested") return { label: "Asked for changes", tone: "neutral" };
  if (status === "rejected") return { label: "Said no", tone: "neutral" };
  return isLate ? { label: "Late", tone: "danger" } : { label: "Waiting", tone: "warning" };
}

/** How long a family took: "The same day", "3 days"; a dash while they have not answered. */
export function tookText({ daysTaken }: AnswerReportRow): string {
  if (daysTaken === null) return "—";
  if (daysTaken === 0) return "The same day";
  return daysTaken === 1 ? "1 day" : `${daysTaken} days`;
}

/** How many come of those who are asked: "22 of 40". */
export const comingText = ({ coming, invited }: GuestReportRow): string =>
  `${coming} of ${invited}`;

/** Those a function still waits for, a "maybe" among them; "Nobody" once all have answered. */
export function toAnswerText({ noReply, maybe }: GuestReportRow): string {
  const waiting = noReply + maybe;
  return waiting === 0 ? "Nobody" : String(waiting);
}

/** What a kitchen counts first, as the headcount has it: "18 veg, 4 non-veg", then the rest by name. */
export function platesText({ diets, coming }: GuestReportRow): string {
  if (coming === 0) return "—";
  const eating = (wanted: readonly GuestReportRow["diets"][number]["diet"][]): number =>
    diets.filter(({ diet }) => wanted.includes(diet)).reduce((sum, { guests }) => sum + guests, 0);
  const plates = [
    { guests: eating(VEG_DIETS), of: "veg" },
    { guests: eating(["non_veg"]), of: "non-veg" },
    { guests: eating(["eggetarian", "other"]), of: "other" },
    { guests: eating([null]), of: "not asked" },
  ];
  const said = plates.filter(({ guests, of }) => of === "veg" || guests > 0);
  return said.map(({ guests, of }) => `${guests} ${of}`).join(", ");
}

/** Where a vendor stands with a wedding, and that its contract is still to be signed once it is chosen. */
export function vendorRowChip({ status, contract }: VendorReportRow): RowChip {
  if (status === "option") return { label: "Put forward", tone: "neutral" };
  const isToSign = status === "selected" && contract !== "signed";
  return isToSign ? { label: "Chosen, not signed", tone: "warning" } : chosenChip(status);
}

/** What a vendor brings, by what came in: "3 of 5, 1 late". */
export function bringsText({ brings }: VendorReportRow): string {
  const { total, accepted, late } = brings;
  if (total === 0) return "Nothing yet";
  return `${accepted} of ${total}${late > 0 ? `, ${late} late` : ""}`;
}

/** What a vendor's bills come to, in a word; the amounts are on the wedding's own pages. */
export const BILLS: Readonly<Record<VendorPaymentStanding, string>> = {
  none: "None yet",
  to_pay: "To pay",
  late: "Late",
  part_paid: "Part paid",
  paid: "Paid",
};

/** Where a request to a hotel stands, and how it ended once it has. */
export function requestRowChip({ status, outcome }: HotelRequestReportRow): RowChip {
  if (status !== "closed") return staffEnquiryBadge[status];
  if (outcome === "booked") return { label: "Booked", tone: "success" };
  return { label: outcome ? statusWords(outcome) : "Closed", tone: "neutral" };
}

/** How long a client waited for AMPM's first word: "Under an hour", "5 hours", "3 days". */
export function replyText({ hoursToReply }: HotelRequestReportRow): string {
  if (hoursToReply === null) return "Not yet";
  if (hoursToReply === 0) return "Under an hour";
  if (hoursToReply < 48) return hoursToReply === 1 ? "1 hour" : `${hoursToReply} hours`;
  return `${Math.round(hoursToReply / 24)} days`;
}

/** The last price a client was offered, and that they took it. */
export function offerText({ offer }: HotelRequestReportRow): string {
  if (!offer) return "—";
  const price = formatAmount(clientAmount(offer.amount.minor));
  return offer.isAccepted ? `${price}, accepted` : price;
}
