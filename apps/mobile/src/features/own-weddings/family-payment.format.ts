import {
  clientAmount,
  formatAmount,
  formatDay,
  isPaymentLate,
  stillOwed,
  type FamilyMilestone,
  type FamilyPayment,
  type Money,
  type PaymentMethod,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/** An amount they pay: "₹12,00,000". */
export const priceText = ({ minor }: Money): string => formatAmount(clientAmount(minor));

/* What a family reads of one payment for its wedding (CP-25, D-325). Only what they pay is ever here. */

/** What a payment that is not there means, or one of another family's: the server never says which. */
export const FAMILY_PAYMENT_NOT_FOUND = {
  title: "This payment isn’t here",
  description: "AMPM may have taken it off. Your wedding has everything that is yours.",
} as const;

const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "online",
  bank_transfer: "by bank transfer",
  upi: "by UPI",
  cheque: "by cheque",
  cash: "in cash",
};

/** "15 Nov 2026, by bank transfer" */
export const howPaid = ({ paidOn, method }: Pick<FamilyPayment, "paidOn" | "method">): string =>
  `${formatDay(paidOn)}, ${METHOD[method]}`;

/** "Payment two of four" is "2 of 4": which part of what they pay this is. */
export const whichPart = ({ position, of }: Pick<FamilyMilestone, "position" | "of">): string =>
  of === 1 ? "The one payment for your wedding" : `Payment ${position} of ${of} for your wedding`;

/** What is still to be paid; null while AMPM has not said how much it is. */
export const leftToPay = ({ amount, received }: FamilyMilestone): Money | null =>
  stillOwed(amount, received);

export interface FamilyPaymentChip {
  readonly label: string;
  readonly tone: StatusTone;
}

export function familyPaymentChip(milestone: FamilyMilestone, now: Date): FamilyPaymentChip {
  const { status } = milestone;
  if (status === "paid") return { label: "Paid", tone: "success" };
  if (status === "waived") return { label: "Nothing to pay", tone: "neutral" };
  if (status === "pending") return { label: "Not yet", tone: "neutral" };
  if (isPaymentLate(milestone, now)) return { label: "Late", tone: "danger" };
  return { label: "To pay", tone: "warning" };
}

/** "₹5,00,000 has come so far. " once some of it has. */
const soFar = ({ received }: FamilyMilestone): string =>
  received.minor > 0 ? `${priceText(received)} has come so far. ` : "";

/**
 * Where it stands, and what they do next if anything.
 *
 * @example
 * familyPaymentStanding(milestone, new Date()); // "Please pay it by 15 Dec 2026."
 */
export function familyPaymentStanding(milestone: FamilyMilestone, now: Date): string {
  const { status, amount, dueDate } = milestone;
  if (status === "paid") return "All of it is paid. Thank you.";
  if (status === "waived") return "AMPM isn’t asking for this one.";
  if (status === "pending") {
    const howMuch = amount ? "" : "AMPM tells you how much it is nearer the day. ";
    return `${soFar(milestone)}${howMuch}You don’t need to do anything until AMPM sends its invoice.`;
  }
  if (!dueDate) return `${soFar(milestone)}It’s ready to be paid.`;
  if (isPaymentLate(milestone, now)) {
    return `${soFar(milestone)}It was due on ${formatDay(dueDate)}. If you’ve paid it, tell AMPM and they’ll look for it.`;
  }
  const what = milestone.received.minor > 0 ? "the rest" : "it";
  return `${soFar(milestone)}Please pay ${what} by ${formatDay(dueDate)}.`;
}
