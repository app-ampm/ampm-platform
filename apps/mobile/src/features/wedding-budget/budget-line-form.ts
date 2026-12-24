import {
  MAX_BUDGET_AMOUNT,
  moneyFromRupees,
  rupeesFromMinor,
  type BudgetLineCreateInput,
  type BudgetLineFinanceView,
  type BudgetLineInternalView,
  type BudgetLineUpdateInput,
  type BudgetSide,
  type Money,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { SIDE_NAME, WHOLE_WEDDING } from "./budget.format";

/*
 * What the form for a line of the budget holds and sends (TW-36, TW-37). Amounts are typed in rupees. What a
 * line costs AMPM is sent only by someone who may set it. No fetching, no rendering.
 */

/** The choice that a line is for all of the wedding, and the one that nobody has said who it is bought from. */
/** The choice that stands for none: the whole wedding, no side. */
export const NONE = "none";

export interface BudgetLineDraft {
  readonly title: string;
  readonly categoryId: string;
  readonly functionId: string;
  readonly planned: string;
  readonly side: BudgetSide | typeof NONE;
  readonly description: string;
  readonly cost: string;
  readonly notes: string;
}

/** A line with what it costs AMPM and the contract it is on, for someone who may know. */
export type EditedLine = BudgetLineInternalView &
  Partial<Pick<BudgetLineFinanceView, "cost" | "contract">>;

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const BUDGET_LINE_LABELS = {
  title: "What it’s for",
  categoryId: "Category",
  planned: "Planned amount",
  cost: "Our cost",
} as const;
export type BudgetLineField = keyof typeof BUDGET_LINE_LABELS;
export const BUDGET_LINE_FIELD_ORDER = Object.keys(
  BUDGET_LINE_LABELS,
) as readonly BudgetLineField[];
export type BudgetLineErrors = Readonly<Record<BudgetLineField, string | undefined>>;

const rupees = (amount: Money | null | undefined): string =>
  amount ? rupeesFromMinor(amount.minor) : "";

export function draftFromLine(line: EditedLine | null): BudgetLineDraft {
  return {
    title: line?.title ?? "",
    categoryId: line?.category.id ?? "",
    functionId: line?.function?.id ?? NONE,
    planned: rupees(line?.estimate),
    side: line?.side ?? NONE,
    description: line?.description ?? "",
    cost: rupees(line?.cost),
    notes: line?.internalNotes ?? "",
  };
}

/**
 * What is wrong with an amount typed in rupees; an empty one is fine unless it must be given.
 *
 * @example
 * rupeesFault("12 lakh", "planned amount"); // "Enter the planned amount in rupees, such as 25000"
 */
export function rupeesFault(text: string, field: string, isRequired = false): string | undefined {
  if (text.trim() === "") return isRequired ? `Enter the ${field}` : undefined;
  const amount = moneyFromRupees(text);
  if (!amount) return `Enter the ${field} in rupees, such as 25000`;
  return amount.minor > MAX_BUDGET_AMOUNT ? "That is more than a line can hold" : undefined;
}

export function checkBudgetLine(draft: BudgetLineDraft): BudgetLineErrors {
  return {
    title: textOrNull(withoutNul(draft.title)) === null ? "Say what it is for" : undefined,
    categoryId: draft.categoryId === "" ? "Choose a category" : undefined,
    planned: rupeesFault(draft.planned, "planned amount"),
    cost: rupeesFault(draft.cost, "cost"),
  };
}

/** What a new line sends, once the draft has passed its checks; its cost only from someone who may set it. */
export function budgetLineBody(draft: BudgetLineDraft, setsCost: boolean): BudgetLineCreateInput {
  const text = (value: string) => textOrNull(withoutNul(value));
  return {
    categoryId: draft.categoryId,
    functionId: draft.functionId === NONE ? null : draft.functionId,
    title: withoutNul(draft.title).trim(),
    description: text(draft.description),
    estimate: moneyFromRupees(draft.planned),
    side: draft.side === NONE ? null : draft.side,
    internalNotes: text(draft.notes),
    ...(setsCost ? { cost: moneyFromRupees(draft.cost) } : {}),
  };
}

/** What an edit sends: only what changed since the sheet opened. */
export const budgetLineChanges = (
  draft: BudgetLineDraft,
  line: EditedLine,
  setsCost: boolean,
): BudgetLineUpdateInput =>
  changedEntries(budgetLineBody(draft, setsCost), budgetLineBody(draftFromLine(line), setsCost));

/** Who it can be bought from, and that nobody has said yet. */
export const SIDE_OPTIONS: readonly SelectOption<BudgetSide | typeof NONE>[] = [
  { value: NONE, label: "Not said yet" },
  { value: "hotel", label: SIDE_NAME.hotel },
  { value: "vendor", label: SIDE_NAME.vendor },
];

interface Named {
  readonly id: string;
  readonly name: string;
}

/** These records as a list's choices, with the line's own while it is no longer among them. */
export function choicesOf(
  records: readonly Named[],
  own: Named | null | undefined,
): readonly SelectOption<string>[] {
  const all = own && !records.some(({ id }) => id === own.id) ? [own, ...records] : records;
  return all.map(({ id, name }) => ({ value: id, label: name }));
}

/** What a line can be for: the whole wedding, then its functions. */
export const functionChoices = (
  functions: readonly Named[],
  own: Named | null | undefined,
): readonly SelectOption<string>[] => [
  { value: NONE, label: WHOLE_WEDDING },
  ...choicesOf(functions, own),
];
