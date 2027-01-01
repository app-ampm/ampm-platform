import {
  capitalised,
  clientAmount,
  formatAmount,
  formatDay,
  formatNearDay,
  isPaymentLate,
  stillOwed,
  type FamilyMilestone,
  type FamilyPayment,
  type Money,
  type PaymentMethod,
} from "@ampm/core";

/** An amount they pay: "₹12,00,000". */
export const priceText = ({ minor }: Money): string => formatAmount(clientAmount(minor));

/* What a family reads of one payment for its wedding (CP-25, D-325). Only what they pay is ever here. */

/** What a payment that is not there means, or one of another family's: the server never says which. */
export const FAMILY_PAYMENT_NOT_FOUND = {
  title: "This payment isn’t here",
  description: "AMPM may have taken it off. Your wedding has everything that is yours.",
} as const;

/** What stands for the amount of a payment nobody has put a figure on. */
export const THE_REST = "The rest";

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

/**
 * Its day in the list of them all.
 *
 * @example
 * paymentDay(milestone, new Date()); // "Paid 2 October"
 */
export function paymentDay(milestone: FamilyMilestone, now: Date): string {
  const { status, dueDate, payments, saidPaidAt } = milestone;
  if (status === "waived") return "Nothing to pay";
  if (status === "paid") {
    const last = payments
      .map(({ paidOn }) => paidOn)
      .sort()
      .at(-1);
    return last ? `Paid ${formatNearDay(last, now)}` : "Paid";
  }
  if (saidPaidAt) return "AMPM is checking";
  if (!dueDate) return "No day yet";
  const due = `due ${formatNearDay(dueDate, now)}`;
  return isPaymentLate(milestone, now) ? `Late, ${due}` : capitalised(due);
}

/** "₹2,50,000 left", of one that has come in part; null for any other. */
export function partLeft(milestone: FamilyMilestone): string | null {
  const left = leftToPay(milestone);
  const isPart = milestone.received.minor > 0 && left !== null && left.minor > 0;
  return isPart ? `${priceText(left)} left` : null;
}

/** Whether it waits for them: AMPM has sent its invoice, and they haven’t said it is paid. */
export const isToPay = ({ status, saidPaidAt }: FamilyMilestone): boolean =>
  status === "invoiced" && !saidPaidAt;

/** What a page of one asks them to do: "Pay ₹12,50,000"; its name where no amount is on it. */
export function payTitle(milestone: FamilyMilestone): string {
  const left = leftToPay(milestone);
  return left ? `Pay ${priceText(left)}` : milestone.name;
}

/** "by 5 January", or "due since 5 January" once that has passed; null while it has no day. */
function payBy(milestone: FamilyMilestone, now: Date): string | null {
  const { dueDate } = milestone;
  if (!dueDate) return null;
  const day = formatNearDay(dueDate, now);
  return isPaymentLate(milestone, now) ? `due since ${day}` : `by ${day}`;
}

/**
 * The same with its day, over the card that asks for it.
 *
 * @example
 * payHeading(milestone, new Date()); // "Pay ₹12,50,000 by 5 January"
 */
export function payHeading(milestone: FamilyMilestone, now: Date): string {
  const by = payBy(milestone, now);
  if (!by) return payTitle(milestone);
  return `${payTitle(milestone)}${isPaymentLate(milestone, now) ? "," : ""} ${by}`;
}

/**
 * Under the title of one payment: which it is, and by when while it waits.
 *
 * @example
 * paymentAbout(milestone, new Date()); // "Before the invitations go. Payment 2 of 3, by 4 January"
 */
export function paymentAbout(milestone: FamilyMilestone, now: Date): string {
  if (!isToPay(milestone)) return whichPart(milestone);
  const { name, position, of } = milestone;
  const which = [`Payment ${position} of ${of}`, payBy(milestone, now)].filter(Boolean).join(", ");
  return leftToPay(milestone) ? `${name}. ${which}` : which;
}

/** What happens once they have said it is paid. */
export const saidPaidWords = (saidPaidAt: string): string =>
  `You told AMPM on ${formatDay(saidPaidAt)} that it’s paid. They’re looking for it, and tell you once it has come.`;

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
  if (milestone.saidPaidAt) return `${soFar(milestone)}${saidPaidWords(milestone.saidPaidAt)}`;
  if (!dueDate) return `${soFar(milestone)}It’s ready to be paid.`;
  if (isPaymentLate(milestone, now)) {
    return `${soFar(milestone)}It was due on ${formatDay(dueDate)}. If you’ve paid it, say so here and AMPM looks for it.`;
  }
  const what = milestone.received.minor > 0 ? "the rest" : "it";
  return `${soFar(milestone)}Please pay ${what} by ${formatDay(dueDate)}.`;
}
