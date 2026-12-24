import { Injectable } from "@nestjs/common";
import type { WeddingAccountSetup } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { WeddingLink } from "../../../db/wedding-link.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/**
 * What a wedding needs of the service agreements (GP-27, D-304): the account's agreements that belong to
 * no wedding yet, and linking them to a new one. It says which service each is for and where it stands,
 * never its fee or its terms.
 */
@Injectable()
export class AgreementLinks {
  constructor(private readonly prisma: PrismaService) {}

  /** The account's agreements that belong to no wedding, newest first; a cancelled one is left out. */
  async unlinked(accountId: string): Promise<WeddingAccountSetup["serviceAgreements"]> {
    const rows = await this.prisma.serviceAgreement.findMany({
      where: { accountId, projectId: null, deletedAt: null, status: { not: "cancelled" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, status: true, serviceType: { select: { name: true } } },
    });
    return rows.map(({ id, status, serviceType }) => ({
      id,
      status,
      serviceName: serviceType.name,
    }));
  }

  /**
   * Links the account's unlinked agreements to a wedding, only those in `ids` when given, and answers the
   * ids it linked: one missing was another account's, cancelled, or already on a wedding.
   */
  async link(
    { accountId, projectId, ids, actorId }: WeddingLink,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const rows = await tx.serviceAgreement.updateManyAndReturn({
      where: {
        accountId,
        projectId: null,
        deletedAt: null,
        status: { not: "cancelled" },
        ...(ids ? { id: { in: [...ids] } } : {}),
      },
      data: { projectId, updatedBy: actorId },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /** Whether a live agreement already belongs to a wedding. */
  async isOn(agreementId: string, projectId: string): Promise<boolean> {
    const where = { id: agreementId, projectId, deletedAt: null };
    return (await this.prisma.serviceAgreement.count({ where })) > 0;
  }
}
