import { z } from "zod";

import { clientApproval, staffApproval } from "./approvals";
import { budgetLineClientView } from "./budget";
import { isoDateTime, money, uuid } from "./common";

/*
 * What stands behind one line of a wedding's budget (phase 2 slice 3b, D-323): each time the family was asked
 * about it, what Finance put right afterwards, and the hotels' proposals a line can be made from.
 */

const named = z.object({ id: uuid, name: z.string() });

/** An amount the family approved, as Finance corrected it, and why (AC-36.2). The team's to read. */
export const budgetCorrection = z.object({
  id: uuid,
  from: money,
  to: money,
  reason: z.string(),
  /** Who at AMPM corrected it; null for an account that is gone. */
  by: z.string().nullable(),
  at: isoDateTime,
});
export type BudgetCorrection = z.infer<typeof budgetCorrection>;

/** What has happened with one line between AMPM and the family (TW-37), each part the newest first. */
export const budgetLineHistory = z.object({
  /** Each time they were asked: the words and the amount as they were then, and what each of them said. */
  asks: z.array(staffApproval),
  corrections: z.array(budgetCorrection),
});
export type BudgetLineHistory = z.infer<typeof budgetLineHistory>;

/**
 * One line of the budget on the family's own page, where they answer about it (CP-25, CP-35): the line as it
 * stands, and each time they were asked, the newest first.
 */
export const clientBudgetLine = z.object({
  line: budgetLineClientView,
  /** Whether AMPM shows them what it plans before it asks (`budget.family_view`). */
  showsPlanned: z.boolean(),
  /** The vendor whose price they said yes to for it, and that price; null where they agreed to it another way. */
  vendorPrice: z.object({ vendorName: z.string(), amount: money }).strict().nullable(),
  asks: z.array(
    z.object({
      /** What AMPM wrote about the line when it asked. */
      description: z.string().nullable(),
      approval: clientApproval,
    }),
  ),
});
export type ClientBudgetLine = z.infer<typeof clientBudgetLine>;

/** A hotel's proposal the family accepted, whose price the budget does not have yet. */
export const budgetProposal = z.object({
  id: uuid,
  hotel: named,
  versionNumber: z.number().int(),
  /** What the family agreed to pay for it. */
  amount: money,
  acceptedAt: isoDateTime.nullable(),
});
export type BudgetProposal = z.infer<typeof budgetProposal>;

export const budgetProposalList = z.object({ items: z.array(budgetProposal) });
export type BudgetProposalList = z.infer<typeof budgetProposalList>;

/** Put an accepted proposal on the budget, as one line of this category, approved at the price they accepted. */
export const budgetFromProposalRequest = z.object({ proposalId: uuid, categoryId: uuid }).strict();
export type BudgetFromProposalRequest = z.infer<typeof budgetFromProposalRequest>;
