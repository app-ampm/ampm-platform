import {
  indiaDay,
  INVOICE_DAYS_MESSAGE,
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type IssuedInvoiceInput,
  type IssuedInvoiceUpdateRequest,
  type PaymentMilestone,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { amountFault } from "./payment-form";

/*
 * What the form for an invoice holds and sends (TW-81, D-325): what is printed on it, whoever made it. The
 * suppliers' bills share it, and add who it is from. No fetching, no rendering.
 */

export interface InvoiceDraft {
  readonly number: string;
  readonly issueDate: string;
  readonly dueDate: string;
  readonly amount: string;
  readonly notes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const INVOICE_LABELS = {
  number: "Invoice number",
  amount: "Amount",
  issueDate: "Its date",
  dueDate: "Due by",
} as const;
export type InvoiceField = keyof typeof INVOICE_LABELS;
export const INVOICE_FIELD_ORDER = Object.keys(INVOICE_LABELS) as readonly InvoiceField[];
export type InvoiceErrors = Readonly<Record<InvoiceField, string | undefined>>;

/** What is printed on an invoice that is there. */
interface Printed {
  readonly number: string;
  readonly issueDate: string;
  readonly dueDate: string;
  readonly internalNotes: string | null;
}

export const draftFromPrinted = (printed: Printed, minor: number): InvoiceDraft => ({
  number: printed.number,
  issueDate: printed.issueDate,
  dueDate: printed.dueDate,
  amount: rupeesFromMinor(minor),
  notes: printed.internalNotes ?? "",
});

export const newInvoiceDraft = (): InvoiceDraft => ({
  number: "",
  issueDate: indiaDay(new Date()),
  dueDate: "",
  amount: "",
  notes: "",
});

/** The invoice of a part as it is; a new one asks for what the part does, by the same day. */
export function draftFromInvoice({
  invoice,
  amount,
  dueDate,
}: Pick<PaymentMilestone, "invoice" | "amount" | "dueDate">): InvoiceDraft {
  if (invoice) return draftFromPrinted(invoice, invoice.amount.minor);
  return {
    ...newInvoiceDraft(),
    amount: amount ? rupeesFromMinor(amount.minor) : "",
    dueDate: dueDate ?? "",
  };
}

const dayFault = (day: string): string | undefined =>
  isIsoDate(day) ? undefined : "Choose the day printed on it";

/**
 * @param latest the last day it can be from: a supplier's cannot be from a day still to come
 */
export function checkInvoice(
  { number, issueDate, dueDate, amount }: InvoiceDraft,
  latest?: string,
): InvoiceErrors {
  const isAhead = latest !== undefined && isIsoDate(issueDate) && issueDate > latest;
  const endsFirst = isIsoDate(issueDate) && isIsoDate(dueDate) && dueDate < issueDate;
  return {
    number: textOrNull(withoutNul(number)) === null ? "Enter the number printed on it" : undefined,
    amount: amountFault(amount),
    issueDate: isAhead ? "That day is still to come" : dayFault(issueDate),
    dueDate: endsFirst ? INVOICE_DAYS_MESSAGE : dayFault(dueDate),
  };
}

export const amountOf = ({ amount }: Pick<InvoiceDraft, "amount">) =>
  moneyFromRupees(amount) ?? ({ minor: 0, currency: "INR" } as const);

/** What every invoice sends but its amount, once the draft has passed its checks. */
export const printedBody = ({ number, issueDate, dueDate, notes }: InvoiceDraft) => ({
  number: withoutNul(number).trim(),
  issueDate,
  dueDate,
  internalNotes: textOrNull(withoutNul(notes)),
});

export const invoiceBody = (draft: InvoiceDraft) =>
  ({ ...printedBody(draft), amount: amountOf(draft) }) satisfies IssuedInvoiceInput;

/** What an edit sends: only what changed since the sheet opened. */
export const invoiceChanges = (
  draft: InvoiceDraft,
  milestone: Pick<PaymentMilestone, "invoice" | "amount" | "dueDate">,
): IssuedInvoiceUpdateRequest =>
  changedEntries(invoiceBody(draft), invoiceBody(draftFromInvoice(milestone)));
