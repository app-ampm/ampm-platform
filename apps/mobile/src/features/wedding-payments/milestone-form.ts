import {
  isIsoDate,
  moneyFromRupees,
  rupeesFromMinor,
  type MilestoneCreateInput,
  type MilestoneUpdateRequest,
  type PaymentMilestone,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { amountFault } from "./payment-form";

/* What the form for one part a client pays in holds and sends (TW-82, D-325). No fetching, no rendering. */

export interface MilestoneDraft {
  readonly name: string;
  readonly amount: string;
  readonly dueDate: string;
}

/** The fields, in the order the sheet shows them, with their labels. */
export const MILESTONE_LABELS = {
  name: "What it’s for",
  amount: "How much",
  dueDate: "Due by",
} as const;
export type MilestoneField = keyof typeof MILESTONE_LABELS;
export const MILESTONE_FIELD_ORDER = Object.keys(MILESTONE_LABELS) as readonly MilestoneField[];

export const draftFromMilestone = (milestone: PaymentMilestone | null): MilestoneDraft => ({
  name: milestone?.name ?? "",
  amount: milestone?.amount ? rupeesFromMinor(milestone.amount.minor) : "",
  dueDate: milestone?.dueDate ?? "",
});

const isEmpty = (text: string): boolean => textOrNull(withoutNul(text)) === null;

/** An amount and a day may both wait: with no amount it is "the rest", which the final account settles. */
export function checkMilestone(
  { name, amount, dueDate }: MilestoneDraft,
  hasMoney: boolean,
): Record<MilestoneField, string | undefined> {
  const isOpen = amount.trim() === "" && !hasMoney;
  return {
    name: isEmpty(name) ? "Say what it is for" : undefined,
    amount: isOpen ? undefined : amountFault(amount),
    dueDate: dueDate === "" || isIsoDate(dueDate) ? undefined : "Choose a day, or leave it empty",
  };
}

export const milestoneBody = ({ name, amount, dueDate }: MilestoneDraft) =>
  ({
    name: withoutNul(name).trim(),
    amount: moneyFromRupees(amount),
    dueDate: dueDate || null,
  }) satisfies MilestoneCreateInput;

/** What an edit sends: only what changed since the sheet opened. */
export const milestoneChanges = (
  draft: MilestoneDraft,
  milestone: PaymentMilestone,
): MilestoneUpdateRequest =>
  changedEntries(milestoneBody(draft), milestoneBody(draftFromMilestone(milestone)));
