import {
  clientAmount,
  formatAmount,
  formatNearDay,
  type BudgetLineClientView,
  type ClientBudgetLine,
  type Money,
} from "@ampm/core";

import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";

/* What a family reads about one line of their own budget (CP-25, CP-35, D-323). No fetching. */

/** What a line that is not there means, or one AMPM no longer shares: the server never says which. */
export const FAMILY_LINE_NOT_FOUND = {
  title: "This isn’t in your budget",
  description: "We may have taken it off, or it’s for another wedding.",
} as const;

export const priceOf = ({ minor }: Money): string => formatAmount(clientAmount(minor));

/** What it is sorted under and what it is for: "Décor. Sangeet", "Photography. The whole wedding". */
export const lineAbout = ({ category, function: at }: BudgetLineClientView): string =>
  `${category.name}. ${at?.name ?? WHOLE_WEDDING}`;

export type FamilyAsk = ClientBudgetLine["asks"][number];

/** The question that waits for the family's answer; undefined while none does. */
export const waitingAsk = ({ asks }: ClientBudgetLine): FamilyAsk | undefined =>
  asks.find(({ approval }) => approval.status === "submitted");

/** The questions they have settled; one AMPM took back unanswered is not theirs to read about. */
export const answeredAsks = ({ asks }: ClientBudgetLine): readonly FamilyAsk[] =>
  asks.filter(({ approval }) => approval.decidedAt !== null);

/** What stands before their answer to a new amount: the one they approved, which a yes replaces. */
export function standsUntil({ approved }: BudgetLineClientView): string | null {
  if (!approved) return null;
  return `You approved ${priceOf(approved)} before. That stands unless you say yes to this.`;
}

/** How an amount came to be agreed: a vendor's price, their yes to the line, or the hotel's proposal. */
function agreedWords(approved: Money, { asks, vendorPrice }: ClientBudgetLine): string {
  if (vendorPrice?.amount.minor === approved.minor) {
    return `You said yes to this price from ${vendorPrice.vendorName}. We’ll ask you before it changes.`;
  }
  const asked = asks.find(({ approval }) => approval.status === "approved")?.approval.amount;
  const yes = vendorPrice?.amount ?? asked;
  if (!yes) return "You agreed this when you accepted the hotel’s proposal.";
  if (yes.minor === approved.minor) return "You said yes to this. We’ll ask you before it changes.";
  return `You said yes to ${priceOf(yes)}. We’ve put the amount right since.`;
}

/**
 * What a line comes to in the list of its category. Where AMPM keeps its plan to itself, one they were not asked
 * about says no more than that.
 *
 * @example
 * lineAmountWords(line, true); // "₹11,00,000 approved, of ₹12,00,000 planned"
 */
export function lineAmountWords(
  { approved, estimate, waitingApprovalId }: BudgetLineClientView,
  showsPlanned: boolean,
): string {
  const isSame = approved?.minor === estimate?.minor;
  if (approved && (isSame || !estimate)) return `${priceOf(approved)} approved`;
  if (approved && estimate)
    return waitingApprovalId
      ? `${priceOf(approved)} approved, now ${priceOf(estimate)}`
      : `${priceOf(approved)} approved, of ${priceOf(estimate)} planned`;
  if (estimate) return `${priceOf(estimate)}${waitingApprovalId ? "" : " planned"}`;
  return showsPlanned ? "No amount yet" : "Nothing approved yet";
}

/** Where a line stands while nothing about it waits for them. */
export function familyStanding(found: ClientBudgetLine, now: Date): string {
  const { line, asks, showsPlanned } = found;
  const { approved, estimate } = line;
  if (approved) return agreedWords(approved, found);
  const last = asks[0]?.approval;
  if (last?.status === "revision_requested" || last?.status === "rejected") {
    const on = last.decidedAt ? ` on ${formatNearDay(last.decidedAt, now)}` : "";
    return `You answered${on}. We’re looking at it again, and will come back to you.`;
  }
  if (estimate) return "This is what we’ve planned. We’ll ask you before it’s settled.";
  return showsPlanned
    ? "We’re still working out what this will cost."
    : "We’ll ask you once there’s an amount to agree on.";
}

/**
 * What one line comes to, a row for each amount there is.
 *
 * @example
 * lineFigures(found); // Planned ₹22,00,000, Approved ₹18,50,000, Not decided ₹3,50,000
 */
export function lineFigures({ line, showsPlanned }: ClientBudgetLine) {
  const { approved, estimate } = line;
  const open = estimate ? estimate.minor - (approved?.minor ?? 0) : 0;
  const isPart = approved !== null && open > 0;
  return [
    ...(estimate || showsPlanned
      ? [
          {
            key: "planned",
            label: "Planned",
            value: estimate ? priceOf(estimate) : "Not known yet",
          },
        ]
      : []),
    { key: "approved", label: "Approved", value: approved ? priceOf(approved) : "Not yet" },
    ...(isPart
      ? [{ key: "open", label: "Not decided", value: formatAmount(clientAmount(open)) }]
      : []),
  ];
}
