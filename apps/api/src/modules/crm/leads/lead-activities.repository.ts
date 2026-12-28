import { Injectable } from "@nestjs/common";
import type { LeadActivityType } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

export interface LeadActivityRow {
  readonly id: string;
  readonly leadId: string;
  readonly activityType: LeadActivityType;
  readonly occurredAt: Date;
  readonly userId: string;
  readonly summary: string | null;
  readonly questionnaireJson: Prisma.JsonValue | null;
  readonly nextFollowUpAt: Date | null;
  readonly createdAt: Date;
}

export interface LeadActivityWriteData {
  readonly leadId: string;
  readonly activityType: LeadActivityType;
  readonly occurredAt: Date;
  readonly userId: string;
  readonly summary: string | null;
  readonly questionnaireJson: Prisma.InputJsonValue | undefined;
  readonly nextFollowUpAt: Date | null;
}

/** A follow-up reminder that is due: the activity, its lead and whom to notify, its owner or whoever planned it (AC-01.5). */
export interface DueReminder {
  readonly activityId: string;
  readonly leadId: string;
  readonly leadName: string;
  readonly ownerUserId: string;
}

function toRow(activity: {
  id: string;
  leadId: string;
  activityType: LeadActivityType;
  occurredAt: Date;
  userId: string;
  summary: string | null;
  questionnaireJson: Prisma.JsonValue | null;
  nextFollowUpAt: Date | null;
  createdAt: Date;
}): LeadActivityRow {
  return activity;
}

@Injectable()
export class LeadActivitiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: LeadActivityWriteData,
    createdBy: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<LeadActivityRow> {
    const activity = await client.leadActivity.create({
      data: {
        leadId: data.leadId,
        activityType: data.activityType,
        occurredAt: data.occurredAt,
        userId: data.userId,
        summary: data.summary,
        ...(data.questionnaireJson !== undefined
          ? { questionnaireJson: data.questionnaireJson }
          : {}),
        nextFollowUpAt: data.nextFollowUpAt,
        createdBy,
      },
    });
    return toRow(activity);
  }

  async listByLead(leadId: string): Promise<LeadActivityRow[]> {
    const rows = await this.prisma.leadActivity.findMany({
      where: { leadId, deletedAt: null },
      orderBy: { occurredAt: "desc" },
    });
    return rows.map(toRow);
  }

  /** Moves a merged duplicate's activities onto the survivor; runs inside the merge transaction. */
  reassignLead(
    fromLeadId: string,
    toLeadId: string,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<unknown> {
    return client.leadActivity.updateMany({
      where: { leadId: fromLeadId, deletedAt: null },
      data: { leadId: toLeadId, updatedBy: actorId },
    });
  }

  /**
   * A new touch answers the calls planned before it: every one when it plans another (one next step to a
   * lead), else those due by `dueBy`, so a note today leaves next week's call standing (D-268).
   */
  async answerFollowUps(
    leadId: string,
    dueBy: Date | null,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    await client.leadActivity.updateMany({
      where: { leadId, nextFollowUpAt: dueBy === null ? { not: null } : { lte: dueBy } },
      data: { nextFollowUpAt: null },
    });
  }

  /** The soonest pending follow-up per lead, for the workspace view (null when none is scheduled). */
  async nextFollowUpByLead(leadIds: string[]): Promise<Map<string, Date>> {
    if (leadIds.length === 0) return new Map();
    const grouped = await this.prisma.leadActivity.groupBy({
      by: ["leadId"],
      where: { leadId: { in: leadIds }, deletedAt: null, nextFollowUpAt: { not: null } },
      _min: { nextFollowUpAt: true },
    });
    const map = new Map<string, Date>();
    for (const row of grouped) {
      if (row._min.nextFollowUpAt) map.set(row.leadId, row._min.nextFollowUpAt);
    }
    return map;
  }

  /**
   * Activities whose follow-up is due, for the reminder job to claim. It goes to the lead's owner, or, on a lead nobody
   * has taken yet (one whose demo opened by itself, D-442), to whoever planned the call.
   */
  async dueReminders(now: Date): Promise<DueReminder[]> {
    const rows = await this.prisma.leadActivity.findMany({
      where: {
        nextFollowUpAt: { not: null, lte: now },
        followUpRemindedAt: null,
        deletedAt: null,
        // Skip leads that are done: a reminder must never fire for a closed or converted lead.
        lead: {
          deletedAt: null,
          status: { notIn: ["closed", "converted"] },
        },
      },
      select: {
        id: true,
        leadId: true,
        userId: true,
        lead: { select: { name: true, ownerUserId: true } },
      },
    });
    return rows.map((row) => ({
      activityId: row.id,
      leadId: row.leadId,
      leadName: row.lead.name,
      ownerUserId: row.lead.ownerUserId ?? row.userId,
    }));
  }

  /**
   * Atomically marks a due reminder as sent, if it is still due and unsent. Returns true for the one
   * caller that marked it, so the reminder is sent exactly once across reruns and concurrent workers
   * (AC-01.5 idempotency). The call itself stands until someone logs how it went (D-268).
   */
  async claim(activityId: string, now: Date): Promise<boolean> {
    const result = await this.prisma.leadActivity.updateMany({
      where: {
        id: activityId,
        deletedAt: null,
        nextFollowUpAt: { not: null, lte: now },
        followUpRemindedAt: null,
      },
      data: { followUpRemindedAt: now },
    });
    return result.count === 1;
  }
}
