import { Injectable } from "@nestjs/common";
import type { BudgetReach } from "@ampm/policy";

import { PROMISED_CHANGE } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { NAMED_FUNCTION } from "../../db/wedding-functions.js";
import type { BudgetLineStatus, Prisma } from "../../generated/prisma/client.js";

/** What a line's own family may read of it: no cost, no note, and nothing about who works on it. */
const CLIENT_SELECT = {
  id: true,
  title: true,
  description: true,
  estimateAmount: true,
  approvedAmount: true,
  status: true,
  category: { select: { id: true, name: true } },
  weddingFunction: { select: { ...NAMED_FUNCTION.select, functionDate: true } },
  // What the family was last asked about it.
  versions: {
    orderBy: { versionNumber: "desc" },
    take: 1,
    select: { versionNumber: true, amount: true, approvalId: true, createdAt: true },
  },
} as const satisfies Prisma.BudgetLineSelect;

/** A vendor's proposal for a line, as the budget names it; what it costs AMPM stays with the proposal. */
const VENDOR_PRICE = {
  select: {
    vendorAssignmentId: true,
    versionNumber: true,
    clientAmount: true,
    assignment: { select: { status: true, vendor: { select: { name: true } } } },
  },
} as const satisfies Prisma.VendorProposalDefaultArgs;

/** One line on the family's own page, with the vendor's price behind what they approved. */
const CLIENT_ONE_SELECT = {
  ...CLIENT_SELECT,
  approval: { select: { vendorProposal: VENDOR_PRICE } },
} as const satisfies Prisma.BudgetLineSelect;

const TEAM_SELECT = {
  ...CLIENT_SELECT,
  projectId: true,
  functionId: true,
  categoryId: true,
  internalCostEstimate: true,
  side: true,
  clientVisible: true,
  approvalId: true,
  approval: {
    select: { budgetAsk: { select: { amount: true } }, vendorProposal: VENDOR_PRICE },
  },
  // Those that wait for the family.
  vendorProposals: {
    where: { status: "shared", deletedAt: null },
    orderBy: { sharedAt: "asc" },
    ...VENDOR_PRICE,
  },
  hotelProposal: {
    select: { enquiryId: true, versionNumber: true, clientTotalAmount: true, decidedAt: true },
  },
  contractId: true,
  contract: {
    select: { id: true, status: true, vendorName: true, hotel: { select: { name: true } } },
  },
  costEntries: { where: { deletedAt: null }, select: { amount: true } },
  // What the family was promised on it, at their own request, and has still to approve (D-327).
  changes: {
    where: PROMISED_CHANGE,
    orderBy: { id: "asc" },
    select: { factsJson: true },
  },
  internalNotes: true,
  updatedAt: true,
} as const satisfies Prisma.BudgetLineSelect;

export type ClientLineRow = Prisma.BudgetLineGetPayload<{ select: typeof CLIENT_SELECT }>;
export type ClientLineOneRow = Prisma.BudgetLineGetPayload<{ select: typeof CLIENT_ONE_SELECT }>;
export type BudgetLineRow = Prisma.BudgetLineGetPayload<{ select: typeof TEAM_SELECT }>;

/** What the team writes of a line, as it is stored: amounts in rupees, to the paisa. */
export interface BudgetLineData {
  readonly categoryId: string;
  readonly functionId: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly estimateAmount: string | null;
  readonly side: BudgetLineRow["side"];
  readonly internalCostEstimate: string | null;
  readonly internalNotes: string | null;
}

/** What a line has from the start when the family agreed to it elsewhere: in a hotel's proposal. */
interface AgreedElsewhere {
  readonly status: BudgetLineStatus;
  readonly approvedAmount: string;
  /** The team plans around it from the start. */
  readonly reviewedAmount: string;
  readonly clientVisible: boolean;
  readonly hotelProposalId: string;
}

/** A change of a line: what the team edits, whether the family sees it, or where it stands. */
type LinePatch = Partial<BudgetLineData> & {
  readonly status?: BudgetLineStatus;
  readonly clientVisible?: boolean;
  readonly approvedAmount?: string;
  readonly contractId?: string | null;
  readonly deletedAt?: Date;
};

/** What an answer of the family makes of a line they were asked about. */
export interface SettledLine {
  readonly status: BudgetLineStatus;
  readonly approvedAmount?: Prisma.Decimal;
  readonly approvalId?: string;
}

/** By category, in the order the categories have, and then as the lines were added. */
const IN_ORDER = [
  { category: { sortOrder: "asc" } },
  { category: { name: "asc" } },
  { createdAt: "asc" },
  { id: "asc" },
] as const satisfies Prisma.BudgetLineOrderByWithRelationInput[];

/** The lines within a reach, as `reachesLine` decides one at a time. */
const within = ({ all, sides }: BudgetReach): Prisma.BudgetLineWhereInput =>
  all ? {} : { side: { in: [...sides] } };

/** Queries on `budget_lines`. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class BudgetLinesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(
    projectId: string,
    reach: BudgetReach,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<BudgetLineRow[]> {
    return tx.budgetLine.findMany({
      where: { AND: [{ projectId, deletedAt: null }, within(reach)] },
      orderBy: [...IN_ORDER],
      select: TEAM_SELECT,
    });
  }

  /** The lines the family of the wedding sees, and no more of them than it may. */
  shared(projectId: string): Promise<ClientLineRow[]> {
    return this.prisma.budgetLine.findMany({
      where: { projectId, clientVisible: true, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: CLIENT_SELECT,
    });
  }

  find(
    projectId: string,
    id: string,
    reach: BudgetReach,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<BudgetLineRow | null> {
    return tx.budgetLine.findFirst({
      where: { AND: [{ id, projectId, deletedAt: null }, within(reach)] },
      select: TEAM_SELECT,
    });
  }

  /** Those of these lines that are the wedding's and within the reach, in the budget's own order. */
  among(
    projectId: string,
    ids: readonly string[],
    reach: BudgetReach,
    tx: Prisma.TransactionClient,
  ): Promise<BudgetLineRow[]> {
    return tx.budgetLine.findMany({
      where: { AND: [{ id: { in: [...ids] }, projectId, deletedAt: null }, within(reach)] },
      orderBy: [...IN_ORDER],
      select: TEAM_SELECT,
    });
  }

  count(projectId: string, tx: Prisma.TransactionClient): Promise<number> {
    return tx.budgetLine.count({ where: { projectId, deletedAt: null } });
  }

  /** One line of those the family sees; null for any other. */
  sharedOne(projectId: string, id: string): Promise<ClientLineOneRow | null> {
    return this.prisma.budgetLine.findFirst({
      where: { id, projectId, clientVisible: true, deletedAt: null },
      select: CLIENT_ONE_SELECT,
    });
  }

  /** Which of these hotels' proposals a line was made from already. */
  async madeFrom(
    proposalIds: readonly string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<ReadonlySet<string>> {
    const lines = await tx.budgetLine.findMany({
      where: { hotelProposalId: { in: [...proposalIds] } },
      select: { hotelProposalId: true },
    });
    return new Set(lines.flatMap(({ hotelProposalId }) => hotelProposalId ?? []));
  }

  create(
    projectId: string,
    data: BudgetLineData | (BudgetLineData & AgreedElsewhere),
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<BudgetLineRow> {
    return tx.budgetLine.create({
      data: { ...data, projectId, createdBy: actorId },
      select: TEAM_SELECT,
    });
  }

  update(
    id: string,
    patch: LinePatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<BudgetLineRow> {
    return tx.budgetLine.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: TEAM_SELECT,
    });
  }

  /**
   * Moves a line on from being asked about: with the family's answer, or because AMPM took the question
   * back. False when another change got there first.
   */
  async settle(
    id: string,
    settled: SettledLine,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.budgetLine.updateMany({
      where: { id, status: "proposed", deletedAt: null },
      data: { ...settled, updatedBy: actorId },
    });
    return count === 1;
  }

  /** Puts a line on a contract, or takes it off. False when the line has moved on from where it was read. */
  async putOnContract(
    { id, status: from }: Pick<BudgetLineRow, "id" | "status">,
    to: { readonly contractId: string | null; readonly status: BudgetLineStatus },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.budgetLine.updateMany({
      where: { id, status: from, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count === 1;
  }
}
