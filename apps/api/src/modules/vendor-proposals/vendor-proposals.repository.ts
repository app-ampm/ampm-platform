import { Injectable } from "@nestjs/common";
import type { VendorProposalStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;

/** What the family may read of a version it was shown: no cost, no quote, and nobody of AMPM's. */
const CLIENT_SELECT = {
  id: true,
  projectId: true,
  vendorAssignmentId: true,
  versionNumber: true,
  title: true,
  description: true,
  inclusions: true,
  clientAmount: true,
  validUntil: true,
  status: true,
  documentId: true,
  sharedAt: true,
  approvalId: true,
  assignment: {
    select: {
      vendor: NAMED,
      category: NAMED,
      weddingFunction: {
        select: { id: true, name: true, functionDate: true, status: true, deletedAt: true },
      },
    },
  },
} as const satisfies Prisma.VendorProposalSelect;

const TEAM_SELECT = {
  ...CLIENT_SELECT,
  internalCost: true,
  quoteId: true,
  quote: { select: { id: true, versionNumber: true } },
  budgetLineId: true,
  budgetLine: { select: { id: true, title: true, deletedAt: true } },
  sender: NAMED,
  decidedAt: true,
  decider: NAMED,
  approval: {
    select: { decisions: { select: { approverUserId: true, comment: true } } },
  },
  updatedAt: true,
} as const satisfies Prisma.VendorProposalSelect;

export type ClientProposalRow = Prisma.VendorProposalGetPayload<{ select: typeof CLIENT_SELECT }>;
export type VendorProposalRow = Prisma.VendorProposalGetPayload<{ select: typeof TEAM_SELECT }>;

/** What a version says, as it is stored. */
export interface VendorProposalData {
  readonly title: string;
  readonly description: string | null;
  readonly inclusions: string[];
  readonly clientAmount: string;
  readonly validUntil: Date | null;
  readonly internalCost: string | null;
  readonly quoteId: string | null;
}

export type VendorProposalPatch = Partial<VendorProposalData> & { readonly documentId?: string };

/** Where a version goes, and what that writes beside it. */
export interface ProposalMove {
  readonly status: VendorProposalStatus;
  readonly sharedAt?: Date;
  readonly sharedBy?: string;
  readonly approvalId?: string;
  readonly budgetLineId?: string;
  readonly decidedAt?: Date;
  readonly decidedBy?: string;
}

/** Each vendor's newest first. */
const IN_ORDER = [
  { vendorAssignmentId: "asc" },
  { versionNumber: "desc" },
] as const satisfies Prisma.VendorProposalOrderByWithRelationInput[];

/** Queries on `vendor_proposals`. The caller has shown that it reaches the wedding. */
@Injectable()
export class VendorProposalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every version of a wedding's, or those of one vendor or one line of the budget. */
  list(
    where: Pick<
      Prisma.VendorProposalWhereInput,
      "projectId" | "vendorAssignmentId" | "budgetLineId" | "status"
    >,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorProposalRow[]> {
    return tx.vendorProposal.findMany({
      where: { ...where, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: TEAM_SELECT,
    });
  }

  /** Every version the family was shown. */
  shown(projectId: string): Promise<ClientProposalRow[]> {
    return this.prisma.vendorProposal.findMany({
      where: { projectId, sharedAt: { not: null }, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: CLIENT_SELECT,
    });
  }

  find(
    where: { readonly id: string; readonly projectId?: string },
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorProposalRow | null> {
    return tx.vendorProposal.findFirst({
      where: { ...where, deletedAt: null },
      select: TEAM_SELECT,
    });
  }

  /** These, for a list of approvals. */
  named(ids: readonly string[]) {
    return this.prisma.vendorProposal.findMany({
      where: { id: { in: [...ids] }, deletedAt: null },
      select: {
        id: true,
        vendorAssignmentId: true,
        title: true,
        clientAmount: true,
        assignment: { select: { vendor: NAMED, weddingFunction: NAMED } },
      },
    });
  }

  /** The next version of what AMPM offers for a vendor's work. */
  async create(
    at: { readonly projectId: string; readonly vendorAssignmentId: string },
    data: VendorProposalData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly id: string; readonly versionNumber: number }> {
    const { _max } = await tx.vendorProposal.aggregate({
      where: { vendorAssignmentId: at.vendorAssignmentId },
      _max: { versionNumber: true },
    });
    const versionNumber = (_max.versionNumber ?? 0) + 1;
    return tx.vendorProposal.create({
      data: { ...at, ...data, versionNumber, createdBy: actorId },
      select: { id: true, versionNumber: true },
    });
  }

  async update(
    id: string,
    patch: VendorProposalPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorProposal.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  /** Moves a version on from where the caller found it. False when it has moved since. */
  async move(
    { id, status }: Pick<VendorProposalRow, "id" | "status">,
    to: ProposalMove,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.vendorProposal.updateMany({
      where: { id, status, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count === 1;
  }

  /** A quote that was a mistake is behind no draft any more. The figures in the draft stay. */
  async forgetQuote(quoteId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.vendorProposal.updateMany({
      where: { quoteId, sharedAt: null },
      data: { quoteId: null, updatedBy: actorId },
    });
  }
}
