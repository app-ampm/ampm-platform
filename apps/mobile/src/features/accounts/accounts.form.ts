import { indiaDay, isIsoDate, isoDateTimeFromDate, type ManualPaymentRequest } from "@ampm/core";

import type { ManualPaymentMethod } from "./accounts.format";

/*
 * Pure form logic for recording a manual payment (TW-14, Finance). The amount is NOT entered — the server
 * takes it from the plan so it can never disagree with the price. Finance supplies the bank reference, the
 * method, and optionally the date it was received (typed as YYYY-MM-DD; sent as a midnight-UTC datetime),
 * which is today in India or earlier: the server refuses a day still to come (D-262).
 */

export interface PaymentDraft {
  readonly reference: string;
  readonly method: ManualPaymentMethod;
  readonly paidAt: string;
}

export function emptyPaymentDraft(): PaymentDraft {
  return { reference: "", method: "bank_transfer", paidAt: "" };
}

export type PaymentErrors = {
  readonly reference: string | undefined;
  readonly paidAt: string | undefined;
};

/** What is wrong with the day the payment was received; nothing for a blank, which means now. */
function paidAtError(paidAt: string, now: Date): string | undefined {
  if (paidAt === "") return undefined;
  if (!isIsoDate(paidAt)) return "Enter a whole date, like 12 February 2027";
  return paidAt > indiaDay(now)
    ? "This day hasn't come yet. Enter today or an earlier day."
    : undefined;
}

export function validatePayment(draft: PaymentDraft, now: Date = new Date()): PaymentErrors {
  return {
    reference: draft.reference.trim() === "" ? "Enter the payment reference" : undefined,
    paidAt: paidAtError(draft.paidAt.trim(), now),
  };
}

export function buildPaymentBody(draft: PaymentDraft): ManualPaymentRequest {
  const paidAt = draft.paidAt.trim();
  return {
    reference: draft.reference.trim(),
    method: draft.method,
    ...(paidAt === "" ? {} : { paidAt: isoDateTimeFromDate(paidAt) }),
  };
}

export function hasPaymentErrors(errors: PaymentErrors): boolean {
  return errors.reference !== undefined || errors.paidAt !== undefined;
}

/**
 * A reason staff give for pausing an account or changing a plan, 3 to 255 characters as the server
 * asks; the message, or undefined when it is fine.
 */
export function reasonError(reason: string): string | undefined {
  const length = reason.trim().length;
  if (length < 3) return "Give a reason of at least 3 characters.";
  return length > 255 ? "Keep the reason under 255 characters." : undefined;
}
