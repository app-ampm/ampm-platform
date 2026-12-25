import { z } from "zod";

import { isoDateTime, money, storableText, uuid } from "./common";
import { contractStatus } from "./contract-status";
import { changeLimits } from "./large-changes";

/*
 * Contracts for a wedding's budget (module G, phase 2 slice 3a, D-322). One budget, three answers, each a
 * model of its own (AC-36.1): the family reads what is planned and approved on the lines shared with it, the
 * team reads every line and its notes, and those who may know AMPM's costs read them beside the prices. A
 * model that leaves an amount out has no field for it. Every amount is in the wedding's one currency.
 */

/** Where a line stands (data-model §9). Contracts, invoices and payments move it on from `approved`. */
export const budgetLineStatus = z.enum([
  "draft",
  "proposed",
  "approved",
  "committed",
  "invoiced",
  "paid",
  "closed",
]);
export type BudgetLineStatus = z.infer<typeof budgetLineStatus>;

/**
 * Who AMPM buys a line from, which is what decides who works on it: the hotel team on what hotels sell and
 * the vendor team on what vendors do (permission-matrix §5.7). Null while nobody has said.
 */
export const budgetSide = z.enum(["hotel", "vendor"]);
export type BudgetSide = z.infer<typeof budgetSide>;

/** The most lines one wedding's budget holds: it is read whole, since its totals are of all of it. */
export const MAX_BUDGET_LINES = 500;
/** The most lines shared with the family, or put to it, in one go. */
export const MAX_BUDGET_LINES_AT_ONCE = 100;

/** The largest amount a line holds, in paise: what its numeric(14,2) columns do. */
export const MAX_BUDGET_AMOUNT = 99_999_999_999_999;
/** An amount of the budget as a request sends it. */
export const budgetAmount = money.refine(
  ({ minor }) => minor >= 0 && minor <= MAX_BUDGET_AMOUNT,
  "Enter an amount of zero or more",
);

const named = z.object({ id: uuid, name: z.string() });
const lineFunction = named.extend({ typeKey: z.string() });

/** What a line says to whoever reads it: CLIENT fields, and none other. */
const lineFields = {
  id: uuid,
  category: named,
  /** The function it is for; null when it is for the whole wedding. */
  function: lineFunction.nullable(),
  title: z.string(),
  description: z.string().nullable(),
  /** What it is planned to cost the family; not known yet, or kept from them (`budget.family_view`), when null. */
  estimate: money.nullable(),
  /** What the family approved, or Finance corrected that to. Nothing else changes it. */
  approved: money.nullable(),
  status: budgetLineStatus,
};

/** One line as the wedding's own family reads it (CP-25). */
export const budgetLineClientView = z.object({
  ...lineFields,
  /** The approval that waits for their answer about it; null when none does. */
  waitingApprovalId: uuid.nullable(),
});
export type BudgetLineClientView = z.infer<typeof budgetLineClientView>;

/** A vendor's work at the price AMPM offers it to the family. */
const vendorPrice = {
  /** The vendor on the wedding, whose page has the proposal. */
  optionId: uuid,
  vendorName: z.string(),
  versionNumber: z.number().int(),
  amount: money,
};

const teamLineFields = {
  ...lineFields,
  side: budgetSide.nullable(),
  /** Whether the family sees the line at all. */
  clientVisible: z.boolean(),
  /** The amount the family last said yes to: another figure than `approved` once Finance corrected it. */
  agreed: money.nullable(),
  /**
   * What AMPM said yes to adding to it, or taking off, at the family's own request, until they approve the
   * amount that comes of it (D-327).
   */
  promised: z.array(
    z.object({ requestId: uuid, number: z.number().int().positive(), amount: money }),
  ),
  /** The hotel's proposal the line was made from, which the family had accepted; null for any other line. */
  proposal: z
    .object({
      enquiryId: uuid,
      versionNumber: z.number().int(),
      amount: money,
      acceptedAt: isoDateTime.nullable(),
    })
    .nullable(),
  /** The vendor's proposal whose price the family said yes to for it (D-332); null for any other line. */
  vendorProposal: z
    .object({
      ...vendorPrice,
      /** The vendor is still on the wedding, so another price is another version of its proposal. */
      isStanding: z.boolean(),
    })
    .nullable(),
  /** Vendors' proposals for it that wait for the family: a choice between them when there are several. */
  vendorsAsked: z.array(z.object(vendorPrice)),
  /** What the family was last asked about it, answered or not; null when it never was. */
  asked: z
    .object({
      approvalId: uuid,
      versionNumber: z.number().int(),
      amount: money,
      askedAt: isoDateTime,
    })
    .nullable(),
  internalNotes: z.string().nullable(),
  updatedAt: isoDateTime,
};

/** One line as the team reads it (TW-36): everything but what it costs AMPM. */
export const budgetLineInternalView = z.object(teamLineFields);
export type BudgetLineInternalView = z.infer<typeof budgetLineInternalView>;

const costFields = {
  /** What it is expected to cost AMPM. */
  cost: money.nullable(),
  /** What its cost entries come to so far: nothing while there are none. */
  spent: money,
  /** The contract with a hotel or a vendor that pays for it; null while it is on none. */
  contract: z.object({ id: uuid, supplierName: z.string(), status: contractStatus }).nullable(),
  /** What is left of the approved amount, or of the planned one before that; null while either is missing. */
  margin: money.nullable(),
  marginPercent: z.number().nullable(),
};

/** One line for those who may know AMPM's costs (TW-36, TW-37). */
export const budgetLineFinanceView = z.object({ ...teamLineFields, ...costFields });
export type BudgetLineFinanceView = z.infer<typeof budgetLineFinanceView>;

const sumFields = {
  planned: money,
  approved: money,
  lines: z.number().int().nonnegative(),
};

/** What the lines beside it add up to: over the whole budget, by category, and by function (AC-07.2). */
const totals = {
  total: z.object(sumFields),
  byCategory: z.array(z.object({ category: named, ...sumFields })),
  /** Functions by day; what is for the whole wedding comes last, with no function. */
  byFunction: z.array(z.object({ function: lineFunction.nullable(), ...sumFields })),
};

/** The budget as the wedding's own family reads it (CP-24): only the lines shared with it. */
export const clientBudget = z.object({
  ...totals,
  lines: z.array(budgetLineClientView),
  /** Whether AMPM shows them what it plans, beside what they approved (`budget.family_view`). */
  showsPlanned: z.boolean(),
});
export type ClientBudget = z.infer<typeof clientBudget>;

/** The budget as the team reads it (TW-36): the lines its reader works on, and nothing of AMPM's costs. */
export const weddingBudget = z.object({
  ...totals,
  lines: z.array(budgetLineInternalView),
  /** How far a change of an agreed amount goes before others must look, or a Super Admin decide (R18). */
  limits: changeLimits,
});
export type WeddingBudget = z.infer<typeof weddingBudget>;

const costSumFields = {
  cost: money,
  /** What the cost entries of every line come to, approved or not. */
  spent: money,
  margin: money,
  marginPercent: z.number().nullable(),
  /** Approved lines with no cost yet, which the three figures leave out. */
  uncosted: z.number().int().nonnegative(),
};

/**
 * The budget with AMPM's costs beside it (TW-36). `costs` is what the approved lines cost and leave, for those
 * who read the whole budget: Finance, the Super Admin and the wedding's Project Manager. It is null for the
 * hotel and vendor teams, who read the costs of their own lines and no total of them (AC-07.2).
 */
export const weddingBudgetFinance = z.object({
  ...totals,
  lines: z.array(budgetLineFinanceView),
  limits: changeLimits,
  costs: z
    .object({
      total: z.object(costSumFields),
      byCategory: z.array(z.object({ categoryId: uuid, ...costSumFields })),
      byFunction: z.array(z.object({ functionId: uuid.nullable(), ...costSumFields })),
    })
    .nullable(),
});
export type WeddingBudgetFinance = z.infer<typeof weddingBudgetFinance>;

const words = (max: number) =>
  storableText()
    .max(max)
    .nullable()
    .transform((text) => text || null);

const lineRequestFields = {
  categoryId: uuid,
  functionId: uuid.nullable(),
  title: storableText().min(1, "Say what it is for").max(255),
  description: words(10_000),
  estimate: budgetAmount.nullable(),
  side: budgetSide.nullable(),
  /** What it costs AMPM. Only for someone who may change AMPM's costs; anyone else is refused. */
  cost: budgetAmount.nullable(),
  internalNotes: words(10_000),
};

/** Add a line: only its category and what it is for must be given. The family sees it once it is shared. */
export const budgetLineCreateRequest = z
  .object({
    ...lineRequestFields,
    functionId: lineRequestFields.functionId.default(null),
    description: lineRequestFields.description.default(null),
    estimate: lineRequestFields.estimate.default(null),
    side: lineRequestFields.side.default(null),
    cost: lineRequestFields.cost.optional(),
    internalNotes: lineRequestFields.internalNotes.default(null),
  })
  .strict();
export type BudgetLineCreateRequest = z.infer<typeof budgetLineCreateRequest>;
/** The same as a form sends it: what has a default may be left out. */
export type BudgetLineCreateInput = z.input<typeof budgetLineCreateRequest>;

/**
 * Edit a line. Only the fields sent change. What the family approved is not here, nor whether they see it:
 * each has a route of its own.
 */
export const budgetLineUpdateRequest = z
  .object(lineRequestFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type BudgetLineUpdateRequest = z.infer<typeof budgetLineUpdateRequest>;
export type BudgetLineUpdateInput = z.input<typeof budgetLineUpdateRequest>;

const lineIds = z
  .array(uuid)
  .min(1, "Choose at least one line")
  .max(MAX_BUDGET_LINES_AT_ONCE)
  .refine((ids) => new Set(ids).size === ids.length, "Each line once");

/** Show these lines to the family, or keep them to the team. */
export const budgetSharingRequest = z.object({ lineIds, clientVisible: z.boolean() }).strict();
export type BudgetSharingRequest = z.infer<typeof budgetSharingRequest>;

/** Ask the family to approve the planned amount of these lines, by a day AMPM may choose. */
export const budgetAskRequest = z.object({ lineIds, answerBy: z.iso.date().optional() }).strict();
export type BudgetAskRequest = z.infer<typeof budgetAskRequest>;

/** Finance corrects an amount the family approved, and says why; the audit log keeps both. */
export const budgetCorrectionRequest = z
  .object({
    approved: budgetAmount,
    reason: storableText().min(1, "Say why it changes").max(1000),
  })
  .strict();
export type BudgetCorrectionRequest = z.infer<typeof budgetCorrectionRequest>;
