import {
  indiaDay,
  isIsoDate,
  moneyFromRupees,
  QUOTE_DAYS_REFUSAL,
  rupeesFromMinor,
  type VendorQuote,
  type VendorQuoteUpdateRequest,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

/* What the form for a vendor's quote holds and sends (TW-62, D-332). No fetching, no rendering. */

/** What the sheet is opened for: a quote to put right, or one to write down. */
export type QuoteTarget = VendorQuote | "new";

export interface QuoteDraft {
  readonly amount: string;
  readonly receivedOn: string;
  readonly validUntil: string;
  readonly internalNotes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const QUOTE_LABELS = {
  amount: "They ask",
  receivedOn: "It came on",
  validUntil: "Good until",
} as const;
export type QuoteField = keyof typeof QUOTE_LABELS;
export const QUOTE_FIELD_ORDER = Object.keys(QUOTE_LABELS) as readonly QuoteField[];
export type QuoteErrors = Readonly<Record<QuoteField, string | undefined>>;

export function draftFromQuote(target: QuoteTarget): QuoteDraft {
  if (target === "new") {
    return { amount: "", receivedOn: indiaDay(new Date()), validUntil: "", internalNotes: "" };
  }
  const { amount, receivedOn, validUntil, internalNotes } = target;
  return {
    amount: rupeesFromMinor(amount.minor),
    receivedOn,
    validUntil: validUntil ?? "",
    internalNotes: internalNotes ?? "",
  };
}

function cameFault(day: string, today: string): string | undefined {
  if (!isIsoDate(day)) return "Say when it came";
  return day > today ? "It can’t come on a day that hasn’t been" : undefined;
}

function untilFault({ receivedOn, validUntil }: QuoteDraft): string | undefined {
  if (validUntil === "") return undefined;
  if (!isIsoDate(validUntil)) return "Choose a day, or leave it empty";
  return validUntil < receivedOn ? QUOTE_DAYS_REFUSAL : undefined;
}

export const checkQuote = (draft: QuoteDraft, today: string): QuoteErrors => ({
  amount: rupeesFault(draft.amount, "amount", true),
  receivedOn: cameFault(draft.receivedOn, today),
  validUntil: untilFault(draft),
});

/** What a quote says, once the draft has passed its checks. */
export const quoteBody = (draft: QuoteDraft) => ({
  amount: moneyFromRupees(draft.amount) ?? ({ minor: 0, currency: "INR" } as const),
  receivedOn: draft.receivedOn,
  validUntil: draft.validUntil || null,
  internalNotes: textOrNull(withoutNul(draft.internalNotes)),
});

/** What an edit sends: only what changed since the sheet opened. */
export const quoteChanges = (draft: QuoteDraft, quote: VendorQuote): VendorQuoteUpdateRequest =>
  changedEntries(quoteBody(draft), quoteBody(draftFromQuote(quote)));
