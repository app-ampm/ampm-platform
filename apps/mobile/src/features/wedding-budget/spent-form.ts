import {
  indiaDay,
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type CostEntry,
  type CostEntryCreateRequest,
  type CostEntryUpdateRequest,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { rupeesFault } from "./budget-line-form";

/* What the form for one cost on a line of the budget holds and sends (TW-37, D-324). No fetching. */

export interface SpentDraft {
  readonly description: string;
  readonly amount: string;
  readonly day: string;
}

/** The fields, in the order the sheet shows them, with their labels. */
export const SPENT_LABELS = {
  description: "What it was for",
  amount: "How much",
  day: "On which day",
} as const;
export type SpentField = keyof typeof SPENT_LABELS;
export const SPENT_FIELD_ORDER = Object.keys(SPENT_LABELS) as readonly SpentField[];

/** A new cost is most often of today. */
export const draftFromSpent = (entry: CostEntry | null): SpentDraft => ({
  description: entry?.description ?? "",
  amount: entry ? rupeesFromMinor(entry.amount.minor) : "",
  day: entry?.incurredAt ?? indiaDay(new Date()),
});

function amountFault(amount: string): string | undefined {
  const fault = rupeesFault(amount, "amount", true);
  if (fault) return fault;
  return moneyFromRupees(amount)?.minor === 0 ? "Enter an amount above zero" : undefined;
}

export function checkSpent(
  { description, amount, day }: SpentDraft,
  now: Date,
): Record<SpentField, string | undefined> {
  const isAhead = isIsoDate(day) && day > indiaDay(now);
  return {
    description: textOrNull(withoutNul(description)) === null ? "Say what it was for" : undefined,
    amount: amountFault(amount),
    day: isAhead ? "That day is still to come" : isIsoDate(day) ? undefined : "Choose a day",
  };
}

/** What a new cost sends; null while its amount cannot be read. */
export function spentBody({ description, amount, day }: SpentDraft): CostEntryCreateRequest | null {
  const money = moneyFromRupees(amount);
  return money && { description: withoutNul(description).trim(), amount: money, incurredAt: day };
}

/** What a correction sends: only what changed since the sheet opened. */
export function spentChanges(draft: SpentDraft, entry: CostEntry): CostEntryUpdateRequest {
  const next = spentBody(draft);
  const { description, amount, incurredAt } = entry;
  return next ? changedEntries(next, { description, amount, incurredAt }) : {};
}
