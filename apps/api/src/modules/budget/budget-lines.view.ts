import {
  internalAmount,
  lineMargin,
  type BudgetLineClientView,
  type BudgetLineCreateRequest,
  type BudgetLineFinanceView,
  type BudgetLineInternalView,
  type BudgetLineUpdateRequest,
  type ClientBudgetLine,
  type FamilyBudgetPolicy,
  type Money,
} from "@ampm/core";

import { moneyToDecimalString, toClientMoney, toInternalMoney } from "../../common/money.js";
import { functionNamed } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { factsOf } from "../changes/large-changes.service.js";
import type {
  BudgetLineData,
  BudgetLineRow,
  ClientLineOneRow,
  ClientLineRow,
} from "./budget-lines.repository.js";
import { supplierName } from "./contracts/contracts.view.js";

/*
 * One serialiser per audience (security.md, AC-36.1): what the family reads is built from a row that holds no
 * cost and no note, and the team's own view leaves the cost to the one for those who may know it.
 */

/** Any amount but what it costs AMPM: the columns a client may be shown. */
const priced = (amount: Prisma.Decimal | null) => (amount === null ? null : toClientMoney(amount));

/** What everybody who sees a line reads of it: CLIENT fields, and none other. */
const shared = (row: ClientLineRow) => ({
  id: row.id,
  category: row.category,
  function: functionNamed(row.weddingFunction),
  title: row.title,
  description: row.description,
  estimate: priced(row.estimateAmount),
  approved: priced(row.approvedAmount),
  status: row.status,
});

/**
 * One line for the wedding's own family (CP-24). What AMPM plans is left out where `budget.family_view` says so, but
 * for a line they are asked about: nobody can answer on an amount they are not shown.
 */
export function toClientLine(
  row: ClientLineRow,
  { showsPlanned }: FamilyBudgetPolicy,
): BudgetLineClientView {
  const isAsked = row.status === "proposed";
  const waitingApprovalId = isAsked ? (row.versions[0]?.approvalId ?? null) : null;
  const line = { ...shared(row), waitingApprovalId };
  return showsPlanned || isAsked ? line : { ...line, estimate: null };
}

/** What the family was last asked about the line. */
function askedOf({ versions: [last] }: ClientLineRow): BudgetLineInternalView["asked"] {
  if (!last || last.approvalId === null) return null;
  const { approvalId, versionNumber, amount, createdAt } = last;
  return {
    approvalId,
    versionNumber,
    amount: toClientMoney(amount),
    askedAt: createdAt.toISOString(),
  };
}

/** The hotel's proposal it was made from, at the price the family accepted. */
function proposalOf({ hotelProposal }: BudgetLineRow): BudgetLineInternalView["proposal"] {
  if (!hotelProposal) return null;
  const { enquiryId, versionNumber, clientTotalAmount, decidedAt } = hotelProposal;
  const acceptedAt = decidedAt?.toISOString() ?? null;
  return { enquiryId, versionNumber, amount: toClientMoney(clientTotalAmount), acceptedAt };
}

/** What AMPM said yes to on it at the family's own request, until they approve the amount that comes of it. */
function promisedOn({ changes }: BudgetLineRow): BudgetLineInternalView["promised"] {
  return changes.flatMap((change) => {
    const facts = factsOf(change);
    if (facts.kind !== "client_request") return [];
    const { request, amount } = facts;
    return [{ requestId: request.id, number: request.number, amount }];
  });
}

type VendorPriceRow = BudgetLineRow["vendorProposals"][number];

/** A vendor's work at the price the family was, or is, asked to pay. */
const vendorPrice = (row: VendorPriceRow) => ({
  optionId: row.vendorAssignmentId,
  vendorName: row.assignment.vendor.name,
  versionNumber: row.versionNumber,
  amount: toClientMoney(row.clientAmount),
});

/** The vendor's proposal behind the approved amount, and whether another price goes through that vendor too. */
function vendorProposalOf({ approval }: BudgetLineRow): BudgetLineInternalView["vendorProposal"] {
  const row = approval?.vendorProposal;
  if (!row) return null;
  const { status } = row.assignment;
  return { ...vendorPrice(row), isStanding: status !== "cancelled" && status !== "declined" };
}

/** The same for the family: whose price they said yes to, and what it was. */
export function toClientVendorPrice({
  approval,
}: ClientLineOneRow): ClientBudgetLine["vendorPrice"] {
  const row = approval?.vendorProposal;
  if (!row) return null;
  const { vendorName, amount } = vendorPrice(row);
  return { vendorName, amount };
}

/** One line for the team (TW-36), with nothing of what it costs AMPM. */
export function toTeamLine(row: BudgetLineRow): BudgetLineInternalView {
  const proposal = proposalOf(row);
  const vendorProposal = vendorProposalOf(row);
  const saidYesTo = priced(row.approval?.budgetAsk?.amount ?? null) ?? vendorProposal?.amount;
  return {
    ...shared(row),
    side: row.side,
    clientVisible: row.clientVisible,
    // Their yes to the line itself is the later one: a line made from a hotel's proposal starts from that.
    agreed: saidYesTo ?? proposal?.amount ?? null,
    proposal,
    vendorProposal,
    vendorsAsked: row.vendorProposals.map(vendorPrice),
    promised: promisedOn(row),
    asked: askedOf(row),
    internalNotes: row.internalNotes,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The contract that pays for the line, by who it is with. */
function contractOf({ contract }: BudgetLineRow): BudgetLineFinanceView["contract"] {
  return (
    contract && { id: contract.id, supplierName: supplierName(contract), status: contract.status }
  );
}

/** What some of AMPM's costs come to. */
export const sumOfCosts = (entries: readonly { readonly amount: Prisma.Decimal }[]): Money =>
  internalAmount(entries.reduce((sum, { amount }) => sum + toInternalMoney(amount).minor, 0));

/** One line for those who may know AMPM's costs (TW-36, TW-37). */
export function toFinanceLine(row: BudgetLineRow): BudgetLineFinanceView {
  const line = toTeamLine(row);
  const cost = row.internalCostEstimate === null ? null : toInternalMoney(row.internalCostEstimate);
  const spent = sumOfCosts(row.costEntries);
  return { ...line, cost, spent, contract: contractOf(row), ...lineMargin({ ...line, cost }) };
}

const stored = (amount: Money | null): string | null =>
  amount === null ? null : moneyToDecimalString(amount);

/** The fields of an edit as they are stored; one that is not sent stays out. */
export function toPatch(request: BudgetLineUpdateRequest): Partial<BudgetLineData> {
  const { estimate, cost, ...rest } = request;
  return {
    ...rest,
    ...(estimate === undefined ? {} : { estimateAmount: stored(estimate) }),
    ...(cost === undefined ? {} : { internalCostEstimate: stored(cost) }),
  };
}

/** A new line as it is stored. */
export function toData(request: BudgetLineCreateRequest): BudgetLineData {
  const { estimate, cost, ...rest } = request;
  return { ...rest, estimateAmount: stored(estimate), internalCostEstimate: stored(cost ?? null) };
}

/** A stored line as an edit would write it, for what the edit changes. */
export const asStored = (row: BudgetLineRow): BudgetLineData => ({
  categoryId: row.categoryId,
  functionId: row.functionId,
  title: row.title,
  description: row.description,
  estimateAmount: row.estimateAmount?.toFixed(2) ?? null,
  side: row.side,
  internalCostEstimate: row.internalCostEstimate?.toFixed(2) ?? null,
  internalNotes: row.internalNotes,
});
