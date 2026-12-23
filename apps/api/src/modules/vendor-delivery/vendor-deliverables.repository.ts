import { Injectable } from "@nestjs/common";
import type { VendorDeliverableStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const NAMED = { select: { id: true, name: true } } as const;

const DELIVERABLE_SELECT = {
  id: true,
  vendorAssignmentId: true,
  functionId: true,
  title: true,
  dueDate: true,
  dueTime: true,
  status: true,
  notes: true,
  deliveredAt: true,
  acceptedAt: true,
  toPutRight: true,
  updatedAt: true,
  receiver: NAMED,
  accepter: NAMED,
  weddingFunction: { select: { id: true, name: true, functionDate: true } },
} as const satisfies Prisma.VendorDeliverableSelect;

export type DeliverableRow = Prisma.VendorDeliverableGetPayload<{
  select: typeof DELIVERABLE_SELECT;
}>;

/** What the team writes of one, as it is stored. */
export interface DeliverableData {
  readonly title: string;
  readonly functionId: string | null;
  readonly dueDate: Date | null;
  readonly dueTime: Date | null;
  readonly notes: string | null;
}

/** Where a move leaves one. */
export interface DeliverableStep {
  readonly status: VendorDeliverableStatus;
  readonly deliveredAt?: Date | null;
  readonly deliveredBy?: string | null;
  readonly acceptedAt?: Date | null;
  readonly acceptedBy?: string | null;
  readonly toPutRight?: string | null;
}

/** The soonest due first; those with no day last, in the order they were written down. */
const IN_ORDER = [
  { dueDate: { sort: "asc", nulls: "last" } },
  { dueTime: { sort: "asc", nulls: "last" } },
  { createdAt: "asc" },
  { id: "asc" },
] as const satisfies Prisma.VendorDeliverableOrderByWithRelationInput[];

/** Queries on `vendor_deliverables`. The caller has shown that it reaches the wedding. */
@Injectable()
export class VendorDeliverablesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What one vendor of a wedding brings. */
  list(
    vendorAssignmentId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<DeliverableRow[]> {
    return tx.vendorDeliverable.findMany({
      where: { vendorAssignmentId, deletedAt: null },
      orderBy: [...IN_ORDER],
      select: DELIVERABLE_SELECT,
    });
  }

  /** Where everything these vendors bring stands, for the report on them (D-342). */
  standing(
    vendorAssignmentIds: readonly string[],
  ): Promise<Pick<DeliverableRow, "vendorAssignmentId" | "status" | "dueDate">[]> {
    return this.prisma.vendorDeliverable.findMany({
      where: { vendorAssignmentId: { in: [...vendorAssignmentIds] }, deletedAt: null },
      select: { vendorAssignmentId: true, status: true, dueDate: true },
    });
  }

  find(
    vendorAssignmentId: string,
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<DeliverableRow | null> {
    return tx.vendorDeliverable.findFirst({
      where: { id, vendorAssignmentId, deletedAt: null },
      select: DELIVERABLE_SELECT,
    });
  }

  async create(
    at: { readonly projectId: string; readonly vendorAssignmentId: string },
    data: DeliverableData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const row = await tx.vendorDeliverable.create({
      data: { ...at, ...data, createdBy: actorId },
      select: { id: true },
    });
    return row.id;
  }

  async update(
    id: string,
    patch: Partial<DeliverableData> | DeliverableStep | { readonly deletedAt: Date },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorDeliverable.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }
}
