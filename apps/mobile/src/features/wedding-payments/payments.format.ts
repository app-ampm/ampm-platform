import {
  capitalised,
  formatDay,
  formatShortDay,
  indiaDay,
  isPaymentLate,
  stillOwed,
  type InvoiceStatus,
  type IssuedInvoice,
  type Money,
  type PaymentEntry,
  type PaymentMethod,
  type PaymentMilestone,
  type WeddingPayments,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { lateWords } from "@/features/tasks/tasks.format";
import { priceText } from "@/features/wedding-budget/budget.format";

/* What the team reads about what a wedding's client pays (TW-81, TW-82, D-325): each part, its invoice, its money. */

/** What a part that is not there means, or one that is not this person's: the server never says which. */
export const MILESTONE_NOT_FOUND = {
  title: "This milestone isn’t here",
  description: "It may have been taken off, or it isn’t one you work on.",
} as const;

/** The amount of a part nobody has put a figure on. */
export const THE_REST = "The rest";

export interface PaymentChip {
  readonly label: string;
  readonly tone: StatusTone;
}

const METHOD: Readonly<Record<PaymentMethod, string>> = {
  gateway: "Paid online",
  bank_transfer: "Bank transfer",
  upi: "UPI",
  cheque: "Cheque",
  cash: "Cash",
};
export const methodName = (method: PaymentMethod): string => METHOD[method];

/** The day the last of these payments was made; null while there is none. */
export const lastPaidOn = (payments: readonly Pick<PaymentEntry, "paidOn">[]): string | null =>
  payments.reduce<string | null>(
    (last, { paidOn }) => (last === null || paidOn > last ? paidOn : last),
    null,
  );

const paidChip = (payments: readonly Pick<PaymentEntry, "paidOn">[], now: Date): PaymentChip => {
  const day = lastPaidOn(payments);
  return { label: day ? `Paid ${formatShortDay(day, now)}` : "Paid", tone: "success" };
};

interface Billed {
  readonly status: InvoiceStatus;
  readonly dueDate: string;
}

/**
 * Where an invoice stands, AMPM's own or a supplier's, on its chip.
 *
 * @example
 * invoiceChip(invoice, payments, new Date()); // { label: "Five days late", tone: "danger" }
 */
export function invoiceChip(
  { status, dueDate }: Billed,
  payments: readonly Pick<PaymentEntry, "paidOn">[],
  now: Date,
): PaymentChip {
  if (status === "draft") return { label: "Not sent yet", tone: "neutral" };
  if (status === "cancelled") return { label: "Cancelled", tone: "neutral" };
  if (status === "paid") return paidChip(payments, now);
  const late = lateWords(dueDate, now);
  if (late) return { label: late, tone: "danger" };
  if (status === "partially_paid") return { label: "Part paid", tone: "warning" };
  return { label: `Due ${formatShortDay(dueDate, now)}`, tone: "warning" };
}

/** On a part the family says it has paid, until Finance finds the money or asks again (D-326). */
export const SAYS_PAID: PaymentChip = { label: "They say it’s paid", tone: "info" };

/** Where a part stands, on its chip. */
export function milestoneChip(milestone: PaymentMilestone, now: Date): PaymentChip {
  const { status, dueDate, payments, saidPaid } = milestone;
  if (status === "waived") return { label: "Let go", tone: "neutral" };
  if (status === "paid") return paidChip(payments, now);
  if (saidPaid) return SAYS_PAID;
  if (isPaymentLate(milestone, now)) {
    return { label: lateWords(dueDate, now) ?? "Late", tone: "danger" };
  }
  if (dueDate === null) return { label: "No day yet", tone: "neutral" };
  const tone = status === "invoiced" ? "warning" : "info";
  return { label: `Due ${formatShortDay(dueDate, now)}`, tone };
}

/**
 * Where a part's invoice stands, beside the day it is due: what is left to do before the family has it, or what they
 * have done since.
 *
 * @example
 * invoiceStep(milestone, new Date()); // { label: "Waits for its file", tone: "warning" }
 */
export function invoiceStep(milestone: PaymentMilestone, now: Date): PaymentChip {
  const { status, invoice, saidPaid } = milestone;
  const isDecided = status === "paid" || status === "waived" || saidPaid !== null;
  if (isDecided || isPaymentLate(milestone, now)) return milestoneChip(milestone, now);
  if (status === "invoiced") {
    const isPart = invoice?.status === "partially_paid";
    return { label: isPart ? "Part paid" : "With the family", tone: "info" };
  }
  if (!invoice) return { label: "Not asked yet", tone: "neutral" };
  return { label: invoice.file ? "Ready to send" : "Waits for its file", tone: "warning" };
}

/** What is still to be paid of a part; null while nobody has said how much it is. */
export const owedOn = ({ amount, received }: PaymentMilestone): Money | null =>
  stillOwed(amount, received);

/** "₹5,00,000 of it has come. " while only some of it has. */
const soFar = ({ received }: PaymentMilestone): string =>
  received.minor > 0 ? `${priceText(received)} of it has come. ` : "";

/** What an invoice that is not sent still waits for. */
const draftWords = ({ file }: Pick<IssuedInvoice, "file">): string =>
  file ? "Its invoice is ready to send." : "Its invoice is written, and waits for its file.";

function pendingWords(milestone: PaymentMilestone): string {
  const { amount, invoice } = milestone;
  if (invoice) return `${soFar(milestone)}${draftWords(invoice)}`;
  if (amount === null) return "How much it is gets settled at the end.";
  return `${soFar(milestone)}No invoice yet, so the family hasn’t been asked for it.`;
}

/** One can be paid before its invoice is sent, which the wedding still can't be closed without. */
function paidWords({ amount, received, invoice }: PaymentMilestone): string {
  const over = amount ? received.minor - amount.minor : 0;
  const more = over > 0 ? `, and ${priceText({ minor: over, currency: "INR" })} more` : "";
  const came = `All of it has come${more}.`;
  if (!invoice) return `${came} It has no invoice yet.`;
  return invoice.status === "draft" ? `${came} ${draftWords(invoice)}` : came;
}

/** "Meera Shah said on 22 Dec 2026 that it’s paid. "; nothing while nobody has. */
const saidWords = ({ saidPaid }: PaymentMilestone): string =>
  saidPaid
    ? `${saidPaid.by ?? "The family"} said on ${formatDay(saidPaid.at)} that it’s paid. Look for it in the bank, then write it down. `
    : "";

/**
 * Where a part stands and what comes next, in a sentence or two.
 *
 * @example
 * milestoneStanding(milestone, new Date()); // "₹12,50,000 is owed by 15 Dec 2026."
 */
export function milestoneStanding(milestone: PaymentMilestone, now: Date): string {
  const { status, dueDate, received, waiveReason } = milestone;
  if (status === "waived") return waiveReason ? `AMPM let it go: “${waiveReason}”` : "Let go.";
  if (status === "pending") return pendingWords(milestone);
  if (status === "paid") return paidWords(milestone);
  const owed = priceText(owedOn(milestone) ?? received);
  const said = saidWords(milestone);
  if (isPaymentLate(milestone, now)) {
    return `${said}${lateWords(dueDate, now) ?? "Late"}. ${owed} is still owed.`;
  }
  return `${said}${soFar(milestone)}${owed} is owed${dueDate ? ` by ${formatDay(dueDate)}` : ""}.`;
}

/** Whether the family heard about it today already, which is all they hear in one day. */
export function wasToldToday({ invoice, remindedAt }: PaymentMilestone, now: Date): boolean {
  const today = indiaDay(now);
  return [invoice?.sentAt, remindedAt].some((at) => at && indiaDay(new Date(at)) === today);
}

/** "₹62,50,000 invoiced, ₹50,00,000 paid"; the first is left out until the family has an invoice. */
export const totalsWords = ({ invoiced, received }: WeddingPayments["totals"]): string => {
  const paid = received.minor > 0 ? `${priceText(received)} paid` : "nothing paid yet";
  return invoiced.minor > 0 ? `${priceText(invoiced)} invoiced, ${paid}` : capitalised(paid);
};

/** Under one payment: how it came, the bank's reference and who wrote it down. */
export function paymentDetail({ method, reference, by }: PaymentEntry): string {
  const how = reference ? `${methodName(method)}, ${reference}` : methodName(method);
  return by ? `${how}. Written down by ${by}` : how;
}

/** The first part whose invoice the family doesn't have, one they paid before there was any included. */
export const nextToInvoice = ({
  milestones,
}: Pick<WeddingPayments, "milestones">): PaymentMilestone | null =>
  milestones.find(
    ({ status, invoice }) =>
      status !== "waived" && (invoice === null || invoice.status === "draft"),
  ) ?? null;

/** The part that is being paid now, which its line of days marks: the first that is not settled. */
export const currentMilestone = ({
  milestones,
}: Pick<WeddingPayments, "milestones">): PaymentMilestone | null =>
  milestones.find(({ status }) => status === "invoiced") ??
  milestones.find(({ status }) => status === "pending") ??
  null;
