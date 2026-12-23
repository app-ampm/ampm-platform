import { Injectable } from "@nestjs/common";
import type { ApprovalStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const ASKED_SELECT = {
  id: true,
  projectId: true,
  recordType: true,
  recordId: true,
  requestedAt: true,
  requestedBy: { select: { name: true } },
  answerBy: true,
  status: true,
  decidedAt: true,
} as const satisfies Prisma.ApprovalSelect;

export type AskedRow = Prisma.ApprovalGetPayload<{ select: typeof ASKED_SELECT }>;

/** A question a family has still to answer. */
export type WaitingRow = Pick<AskedRow, "projectId" | "recordType" | "recordId" | "answerBy">;

const ANSWERED: ApprovalStatus[] = ["approved", "rejected", "revision_requested"];

/** What the families of some weddings were asked, for the reports. The caller has shown that it reaches them. */
@Injectable()
export class AnswerStandingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What they were asked, the newest first and no more than `limit`; a question a newer one replaced is left out. */
  asked(projectIds: readonly string[], limit: number): Promise<AskedRow[]> {
    return this.prisma.approval.findMany({
      where: {
        projectId: { in: [...projectIds] },
        status: { in: ["submitted", ...ANSWERED] },
        deletedAt: null,
      },
      orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
      take: limit,
      select: ASKED_SELECT,
    });
  }

  /** What they have still to answer, the soonest due first. */
  waiting(projectIds: readonly string[]): Promise<WaitingRow[]> {
    return this.prisma.approval.findMany({
      where: { projectId: { in: [...projectIds] }, status: "submitted", deletedAt: null },
      orderBy: [{ answerBy: "asc" }, { id: "asc" }],
      select: { projectId: true, recordType: true, recordId: true, answerBy: true },
    });
  }

  /** How many questions each of them has answered. */
  async given(projectIds: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const groups = await this.prisma.approval.groupBy({
      by: ["projectId"],
      where: { projectId: { in: [...projectIds] }, status: { in: ANSWERED }, deletedAt: null },
      _count: { _all: true },
    });
    return new Map(groups.map(({ projectId, _count }) => [projectId, _count._all]));
  }
}
