import { Injectable } from "@nestjs/common";
import type { ApprovalRecordType } from "@ampm/core";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";

/** A question a family has still to answer, and the day it was asked to answer by. */
export interface AnswerDue {
  readonly id: string;
  readonly projectId: string;
  readonly recordType: ApprovalRecordType;
  readonly recordId: string;
  readonly answerBy: Date;
}

/** The days on `approvals`, for the team's calendar. The caller has shown that it reads these weddings'. */
@Injectable()
export class AnswerDaysRepository {
  constructor(private readonly prisma: PrismaService) {}

  between(projectIds: readonly string[], { from, to }: DaySpan): Promise<AnswerDue[]> {
    return this.prisma.approval.findMany({
      where: {
        projectId: { in: [...projectIds] },
        project: { deletedAt: null, isDemo: false },
        status: "submitted",
        answerBy: { gte: storedDay(from), lte: storedDay(to) },
        deletedAt: null,
      },
      orderBy: [{ answerBy: "asc" }, { id: "asc" }],
      select: { id: true, projectId: true, recordType: true, recordId: true, answerBy: true },
    });
  }
}
