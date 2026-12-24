import {
  marginPercent,
  type ClientApproval,
  type ClientVendorProposal,
  type ClientVendorProposalStanding,
  type VendorProposal,
  type VendorProposalStatus,
  type VendorProposalUpdateRequest,
  type VendorProposalWithCost,
} from "@ampm/core";

import {
  deriveMargin,
  moneyToDecimalString,
  toClientMoney,
  toInternalMoney,
} from "../../common/money.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import { functionOf } from "../vendors/options/vendor-options.view.js";
import type {
  ClientProposalRow,
  VendorProposalData,
  VendorProposalRow,
} from "./vendor-proposals.repository.js";

/*
 * One serialiser per audience (security.md, D-332): the family's is built from a row that holds no cost and no quote,
 * and the team's leaves both to the one for those who may know them.
 */

/** What both sides read of a version. */
const said = (row: ClientProposalRow) => ({
  id: row.id,
  optionId: row.vendorAssignmentId,
  versionNumber: row.versionNumber,
  title: row.title,
  description: row.description,
  inclusions: row.inclusions,
  amount: toClientMoney(row.clientAmount),
  validUntil: row.validUntil && isoDay(row.validUntil),
  hasFile: row.documentId !== null,
});

/** What the one who settled it said; an answer is written once, by one person each. */
function answerTo({ decidedAt, decider, approval }: VendorProposalRow): VendorProposal["answer"] {
  if (!decidedAt || !decider) return null;
  const said = approval?.decisions.find(({ approverUserId }) => approverUserId === decider.id);
  return { at: decidedAt.toISOString(), by: decider, comment: said?.comment ?? null };
}

/** One version for the team, with nothing of what it costs AMPM. */
export function toProposal(row: VendorProposalRow): VendorProposal {
  const { budgetLine, sharedAt, sender } = row;
  return {
    ...said(row),
    status: row.status,
    budgetLine:
      budgetLine?.deletedAt === null ? { id: budgetLine.id, title: budgetLine.title } : null,
    shared: sharedAt && sender && { at: sharedAt.toISOString(), by: sender },
    approvalId: row.approvalId,
    answer: answerTo(row),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The same for those who may know AMPM's costs. */
export function toProposalWithCost(row: VendorProposalRow): VendorProposalWithCost {
  const { clientAmount, internalCost, quote } = row;
  const proposal = { ...toProposal(row), quote };
  if (internalCost === null) return { ...proposal, cost: null, margin: null, marginPercent: null };
  const cost = toInternalMoney(internalCost);
  return {
    ...proposal,
    cost,
    margin: deriveMargin(clientAmount, internalCost),
    marginPercent: marginPercent(proposal.amount, cost),
  };
}

/** Where each version stands for the family; they never hear of a draft. */
const STANDING: Readonly<
  Record<Exclude<VendorProposalStatus, "draft">, ClientVendorProposalStanding>
> = {
  shared: "waiting",
  accepted: "accepted",
  declined: "declined",
  revision_requested: "changes_asked",
  superseded: "replaced",
  withdrawn: "withdrawn",
};

/** One version for the family, with what they were asked about it; null for one they were never shown. */
export function toClientProposal(
  row: ClientProposalRow,
  approval: ClientApproval | undefined,
): ClientVendorProposal | null {
  const { status, sharedAt, assignment } = row;
  if (status === "draft" || sharedAt === null || !approval) return null;
  return {
    ...said(row),
    vendor: assignment.vendor,
    category: assignment.category,
    function: functionOf(assignment),
    standing: STANDING[status],
    sharedAt: sharedAt.toISOString(),
    approval,
  };
}

/** A stored version as a request would send it, for what an edit changes. */
export const asSent = (row: VendorProposalRow) => ({
  title: row.title,
  description: row.description,
  inclusions: row.inclusions,
  amount: toClientMoney(row.clientAmount),
  validUntil: row.validUntil && isoDay(row.validUntil),
  cost: row.internalCost === null ? null : toInternalMoney(row.internalCost),
  quoteId: row.quoteId,
});

type ProposalFields = Required<VendorProposalUpdateRequest>;

export const toProposalData = (request: ProposalFields): VendorProposalData => ({
  title: request.title,
  description: request.description,
  inclusions: request.inclusions,
  clientAmount: moneyToDecimalString(request.amount),
  validUntil: request.validUntil === null ? null : storedDay(request.validUntil),
  internalCost: request.cost === null ? null : moneyToDecimalString(request.cost),
  quoteId: request.quoteId,
});

/** A version as the audit log keeps it: the amounts in rupees, and the days as they read. */
export const proposalImage = (request: ProposalFields) => ({
  ...request,
  amount: moneyToDecimalString(request.amount),
  cost: request.cost === null ? null : moneyToDecimalString(request.cost),
});
