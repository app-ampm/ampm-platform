import {
  formatShortDay,
  isDeliverableLate,
  type VendorDeliverable,
  type VendorDeliverableStatus,
  type VendorDelivery,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { dueInFull, lateWords } from "@/features/tasks/tasks.format";

/* What the team reads about the things a vendor brings (TW-63, D-335): where each stands, and what comes next. */

interface Chip {
  readonly label: string;
  readonly tone: StatusTone;
}

const CHIP: Readonly<Record<VendorDeliverableStatus, Chip>> = {
  pending: { label: "Not started", tone: "neutral" },
  in_progress: { label: "Under way", tone: "info" },
  delivered: { label: "Delivered", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  rejected: { label: "To put right", tone: "danger" },
};

/** Where it stands, and that it is late. */
export function deliverableChips(it: VendorDeliverable, now: Date): readonly Chip[] {
  const late = isDeliverableLate(it, now) ? lateWords(it.dueDate, now) : undefined;
  return [CHIP[it.status], ...(late ? [{ label: late, tone: "danger" } as const] : [])];
}

/** What it is for and by when: "Sangeet. Due Fri 12 Feb 2027 at 18:00"; null when neither was written down. */
export function deliverableAbout(it: VendorDeliverable): string | null {
  const due = dueInFull(it);
  const parts = [it.function?.name, due === null ? undefined : `Due ${due}`].filter(Boolean);
  return parts.length === 0 ? null : parts.join(". ");
}

/** What happened to it last: who saw it arrive, who found it right, or what they have to put right. */
export function deliverableStory(it: VendorDeliverable, now: Date): string | null {
  const { status, toPutRight, delivered, accepted } = it;
  if (status === "rejected") return toPutRight && `To put right: “${toPutRight}”`;
  if (status === "accepted" && accepted) {
    return `Accepted ${formatShortDay(accepted.at, now)} by ${accepted.by.name}`;
  }
  if (status === "delivered" && delivered) {
    return `Marked as delivered ${formatShortDay(delivered.at, now)} by ${delivered.by.name}`;
  }
  return null;
}

/** What each step's button reads. Going back from "delivered" is only ever a mistake put right. */
export function moveLabel(from: VendorDeliverableStatus, to: VendorDeliverableStatus): string {
  switch (to) {
    case "accepted":
      return "Accept";
    case "delivered":
      return "Mark as delivered";
    case "rejected":
      return "Send it back";
    default:
      return from === "delivered" ? "Not delivered yet" : "They’ve started";
  }
}

/** Under the heading: "2 of 4 accepted", or what the list is for while nothing is on it. */
export function deliverySoFar({ items }: Pick<VendorDelivery, "items">): string {
  if (items.length === 0) {
    return "Nothing listed yet. Each thing they owe the wedding goes here, with its day.";
  }
  const accepted = items.filter(({ status }) => status === "accepted").length;
  return `${accepted} of ${items.length} accepted`;
}

export const finishedLine = (
  { at, by }: NonNullable<VendorDelivery["finished"]>,
  now: Date,
): string => `Finished on ${formatShortDay(at, now)}, as ${by.name} said.`;
