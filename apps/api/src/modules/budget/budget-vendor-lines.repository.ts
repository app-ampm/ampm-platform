import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** What the family's yes to a vendor's price makes of its line. */
export interface VendorAgreement {
  readonly approvedAmount: Prisma.Decimal;
  readonly approvalId: string;
  readonly vendorAssignmentId: string;
  /** What it costs AMPM; the line keeps its own when nobody has said. */
  readonly internalCostEstimate: Prisma.Decimal | null;
}

/** `budget_lines` as vendors' proposals reach them (D-332). */
@Injectable()
export class BudgetVendorLinesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes the price a family agreed to: the plan is that price from now on, and they see the line. False when it is
   * no longer one they can say yes to.
   */
  async agree(
    id: string,
    { internalCostEstimate, ...agreed }: VendorAgreement,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.budgetLine.updateMany({
      where: { id, status: { in: ["draft", "approved"] }, deletedAt: null },
      data: {
        ...agreed,
        ...(internalCostEstimate && { internalCostEstimate }),
        estimateAmount: agreed.approvedAmount,
        status: "approved",
        side: "vendor",
        clientVisible: true,
        updatedBy: actorId,
      },
    });
    return count === 1;
  }

  /** The approvals of every vendor's proposal the family was shown for a line, the newest first. */
  async asks(id: string): Promise<string[]> {
    const line = await this.prisma.budgetLine.findUnique({
      where: { id },
      select: {
        vendorProposals: {
          where: { approvalId: { not: null }, deletedAt: null },
          orderBy: { sharedAt: "desc" },
          select: { approvalId: true },
        },
      },
    });
    return line?.vendorProposals.flatMap(({ approvalId }) => approvalId ?? []) ?? [];
  }
}
