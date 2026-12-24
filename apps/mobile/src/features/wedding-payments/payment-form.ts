import {
  formatDay,
  indiaDay,
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type HandPaymentMethod,
  type Money,
  type PaymentEntryInput,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

import { methodName } from "./payments.format";

/* What the form for money that has moved holds and sends (D-325): in from a client, back to them, or out. */

export interface PaidDraft {
  readonly amount: string;
  readonly paidOn: string;
  readonly method: HandPaymentMethod;
  readonly reference: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const PAID_LABELS = {
  amount: "How much",
  paidOn: "On which day",
  reference: "The bank’s reference",
} as const;
export type PaidField = keyof typeof PAID_LABELS;
export const PAID_FIELD_ORDER = Object.keys(PAID_LABELS) as readonly PaidField[];

const METHODS: readonly HandPaymentMethod[] = ["bank_transfer", "upi", "cheque", "cash"];
export const METHOD_OPTIONS: readonly SelectOption<HandPaymentMethod>[] = METHODS.map((value) => ({
  value,
  label: methodName(value),
}));

/** Most often it is all of what is left, and it moved today. */
export const draftFromLeft = (left: Money | null): PaidDraft => ({
  amount: left && left.minor > 0 ? rupeesFromMinor(left.minor) : "",
  paidOn: indiaDay(new Date()),
  method: "bank_transfer",
  reference: "",
});

/**
 * What is wrong with an amount that has to be above zero.
 *
 * @example
 * amountFault("0"); // "Enter an amount above zero"
 */
export function amountFault(text: string): string | undefined {
  const fault = rupeesFault(text, "amount", true);
  if (fault) return fault;
  return moneyFromRupees(text)?.minor === 0 ? "Enter an amount above zero" : undefined;
}

export interface PaidLimits {
  /** The most it can be; left out where more than is owed may come. */
  readonly most?: Money | undefined;
  /** The first day it can have been. */
  readonly earliest?: string | undefined;
}

function dayFault(day: string, earliest: string | undefined, now: Date): string | undefined {
  if (!isIsoDate(day)) return "Choose a day";
  if (day > indiaDay(now)) return "That day is still to come";
  return earliest && day < earliest ? `It can’t be before ${formatDay(earliest)}` : undefined;
}

export function checkPaid(
  { amount, paidOn, reference }: PaidDraft,
  { most, earliest }: PaidLimits,
  now: Date,
): Record<PaidField, string | undefined> {
  const isTooMuch = most !== undefined && (moneyFromRupees(amount)?.minor ?? 0) > most.minor;
  return {
    amount: amountFault(amount) ?? (isTooMuch ? "That is more than is left of it" : undefined),
    paidOn: dayFault(paidOn, earliest, now),
    reference: textOrNull(withoutNul(reference)) === null ? "Enter the reference" : undefined,
  };
}

/** What it sends; null while its amount cannot be read. */
export function paidBody({
  amount,
  paidOn,
  method,
  reference,
}: PaidDraft): PaymentEntryInput | null {
  const money = moneyFromRupees(amount);
  return money && { amount: money, paidOn, method, reference: withoutNul(reference).trim() };
}

/** Whether what is typed is more than was asked for: allowed, since it happens, and said before it is saved. */
export const isOverpaid = (amount: string, left: Money | null): boolean =>
  left !== null && (moneyFromRupees(amount)?.minor ?? 0) > left.minor;
