import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const NAMED = { select: { id: true, name: true } } as const;
const ACCOUNT = {
  id: true,
  status: true,
  totalClientBilled: true,
  totalClientPaid: true,
  totalHotelCost: true,
  totalVendorCost: true,
  totalOtherCost: true,
  preparer: NAMED,
  preparedAt: true,
  approver: NAMED,
  approvedAt: true,
  returner: NAMED,
  returnedAt: true,
  returnReason: true,
  version: true,
} as const satisfies Prisma.ProjectFinalAccountSelect;

export type FinalAccountRow = Prisma.ProjectFinalAccountGetPayload<{ select: typeof ACCOUNT }>;

/** Where the account stands, with all that goes with it: the database holds each to the status. */
export type FinalAccountStand = Required<
  Pick<
    Prisma.ProjectFinalAccountUncheckedCreateInput,
    | "status"
    | "totalClientBilled"
    | "totalClientPaid"
    | "totalHotelCost"
    | "totalVendorCost"
    | "totalOtherCost"
    | "preparedBy"
    | "preparedAt"
    | "approvedBy"
    | "approvedAt"
    | "returnedBy"
    | "returnedAt"
    | "returnReason"
  >
>;

/** Queries on `project_final_accounts`, one row for each wedding. The caller has shown that it reaches the wedding. */
@Injectable()
export class FinalAccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Null while nobody has prepared it yet. */
  find(projectId: string, tx: Tx = this.prisma): Promise<FinalAccountRow | null> {
    return tx.projectFinalAccount.findUnique({ where: { projectId }, select: ACCOUNT });
  }

  /** Those of some weddings; one nobody has prepared yet is not there. */
  ofEach(
    projectIds: readonly string[],
  ): Promise<(FinalAccountRow & { readonly projectId: string })[]> {
    return this.prisma.projectFinalAccount.findMany({
      where: { projectId: { in: [...projectIds] } },
      select: { ...ACCOUNT, projectId: true },
    });
  }

  async create(
    projectId: string,
    stand: Partial<FinalAccountStand>,
    by: string,
    tx: Tx,
  ): Promise<string> {
    const data = { projectId, ...stand, createdBy: by };
    return (await tx.projectFinalAccount.create({ data, select: { id: true } })).id;
  }

  /** Moves it on and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, stand: Partial<FinalAccountStand>, by: string, tx: Tx): Promise<void> {
    const data = { ...stand, updatedBy: by, version: { increment: 1 } };
    await tx.projectFinalAccount.update({ where: { id }, data });
  }
}
