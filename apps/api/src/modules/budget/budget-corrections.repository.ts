import { Injectable } from "@nestjs/common";
import { z } from "zod";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

/** A correction as the audit log keeps it: amounts in rupees, to the paisa. */
const before = z.object({ approvedAmount: z.string() });
const after = before.extend({ reason: z.string() });

/** One amount the family approved, before and after Finance corrected it. */
export interface CorrectionRow {
  readonly id: string;
  readonly from: Prisma.Decimal;
  readonly to: Prisma.Decimal;
  readonly reason: string;
  readonly by: string | null;
  readonly at: Date;
}

/** The most of them read for one line: a handful is already a lot. */
const LIMIT = 100;

/**
 * What Finance corrected on one line of a budget, from the line's own audit rows (AC-36.2), as a
 * subscription's history is read (D-216). Nothing else of the audit log is read here.
 */
@Injectable()
export class BudgetCorrectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. */
  async of(lineId: string): Promise<CorrectionRow[]> {
    const rows = await this.prisma.auditEvent.findMany({
      where: {
        entityType: "budget_line",
        entityId: lineId,
        afterJson: { path: ["override"], equals: true },
      },
      orderBy: { occurredAt: "desc" },
      take: LIMIT,
      select: {
        id: true,
        occurredAt: true,
        actor: { select: { name: true } },
        beforeJson: true,
        afterJson: true,
      },
    });
    return rows.map(({ id, occurredAt, actor, beforeJson, afterJson }) => {
      const { approvedAmount, reason } = after.parse(afterJson);
      return {
        id,
        from: new Prisma.Decimal(before.parse(beforeJson).approvedAmount),
        to: new Prisma.Decimal(approvedAmount),
        reason,
        by: actor?.name ?? null,
        at: occurredAt,
      };
    });
  }
}
