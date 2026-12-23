import {
  costStanding,
  moneyFromRupees,
  rupeesFromMinor,
  wholeBudget,
  type ClientRequestCost,
  type ClientRequestCostRequest,
  type CostStanding,
  type Money,
  type StaffClientRequestDetail,
  type WeddingBudget,
} from "@ampm/core";

import { rupeesFault } from "@/features/wedding-budget/budget-line-form";
import { percentText, shiftText } from "@/features/wedding-budget/budget.format";

/* What a change would cost its family (TW-42, AC-29.2, D-327): the form's draft, and its words. No fetching. */

export interface RequestCostDraft {
  /** Empty until one is chosen. */
  readonly lineId: string;
  readonly way: "more" | "less";
  readonly amount: string;
}

export const COST_LABELS = { lineId: "On which line of the budget", amount: "How much" } as const;
export type CostField = keyof typeof COST_LABELS;
export const COST_FIELD_ORDER: readonly CostField[] = ["lineId", "amount"];

export const draftFromCost = (cost: ClientRequestCost | null): RequestCostDraft => ({
  lineId: cost?.line.id ?? "",
  way: cost && cost.amount.minor < 0 ? "less" : "more",
  amount: cost ? rupeesFromMinor(Math.abs(cost.amount.minor)) : "",
});

/** The draft's amount, below zero when it saves them money; null while it can't be read. */
function amountOf({ way, amount }: RequestCostDraft): Money | null {
  const money = moneyFromRupees(amount);
  return money && { ...money, minor: way === "less" ? -money.minor : money.minor };
}

export function checkCost(draft: RequestCostDraft): Record<CostField, string | undefined> {
  const isNothing = moneyFromRupees(draft.amount)?.minor === 0;
  return {
    lineId: draft.lineId === "" ? "Choose the line it falls on" : undefined,
    amount:
      rupeesFault(draft.amount, "amount", true) ??
      (isNothing ? "Enter an amount above zero" : undefined),
  };
}

/** What saving sends; null while the draft has a fault. */
export function costBody(draft: RequestCostDraft): ClientRequestCostRequest | null {
  const amount = amountOf(draft);
  return amount && { cost: { lineId: draft.lineId, amount } };
}

/** How far the draft goes against the budget as it stands, by the rule the API decides with. */
export function draftStanding(
  draft: RequestCostDraft,
  budget: WeddingBudget | undefined,
): CostStanding | null {
  const amount = amountOf(draft);
  const line = budget?.lines.find(({ id }) => id === draft.lineId);
  if (!budget || !line || !amount || amount.minor === 0) return null;
  const total = wholeBudget(budget.lines);
  return costStanding({ amount, line: line.approved, total }, budget.limits);
}

/**
 * How much a change is of its line and of everything.
 *
 * @example
 * shareWords({ ofLine: 12, ofTotal: 0.8 }); // "12% of the line, 0.8% of the whole budget"
 */
export function shareWords({
  ofLine,
  ofTotal,
}: Pick<CostStanding, "ofLine" | "ofTotal">): string | undefined {
  const parts = [
    ofLine === null ? null : `${percentText(ofLine)} of the line`,
    ofTotal === null ? null : `${percentText(ofTotal)} of the whole budget`,
  ].filter((part) => part !== null);
  return parts.length === 0 ? undefined : parts.join(", ");
}

/** What a yes to a change this large sets going, or who says it; null for one that is not large. */
export function largeWords({
  isLarge,
  needsSuperAdmin,
}: Pick<CostStanding, "isLarge" | "needsSuperAdmin">): string | null {
  if (!isLarge) return null;
  const who = needsSuperAdmin ? "Only a Super Admin says yes to a change this large. " : "";
  return `${who}After a yes, everyone it touches is asked to look again.`;
}

/** "₹50,000 more on Flowers"; null while nobody has said. */
export const costWords = (cost: ClientRequestCost | null): string | null =>
  cost && `${shiftText(cost.amount)} on ${cost.line.title}`;

/** Whether AMPM said yes to one with a cost, which the family has still to approve on the budget. */
export const isPromised = ({ status, cost }: StaffClientRequestDetail): boolean =>
  cost !== null && status === "accepted";

/** Under the cost: how far it goes, and what comes next. */
export function costDetail(request: StaffClientRequestDetail): string | undefined {
  const { cost, status } = request;
  if (!cost) return "Say it before you say yes, if it changes the budget";
  if (isPromised(request)) {
    return `Plan it into ${cost.line.title} on the budget, and ask the family there.`;
  }
  const isOpen = status === "under_review" || status === "clarification_requested";
  const share = shareWords(cost);
  return [share && `${share}.`, isOpen ? largeWords(cost) : null].filter(Boolean).join(" ");
}
