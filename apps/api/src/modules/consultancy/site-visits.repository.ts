import { Injectable } from "@nestjs/common";
import type { SiteVisitListQuery } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma, type SiteVisitStatus } from "../../generated/prisma/client.js";
import type { ReminderDue, ReminderWindow } from "./client-reminders.window.js";

const SITE_VISIT_SELECT = {
  id: true,
  enquiryId: true,
  hotelId: true,
  scheduledAt: true,
  status: true,
  attendeesText: true,
  outcomeInternal: true,
  clientFeedback: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.SiteVisitSelect;

export type SiteVisitRow = Prisma.SiteVisitGetPayload<{ select: typeof SITE_VISIT_SELECT }>;

/** One on the team's calendar, with what its names are looked up by. */
const DAY_SELECT = {
  id: true,
  scheduledAt: true,
  status: true,
  enquiry: {
    select: { id: true, projectId: true, accountId: true, hotelId: true, assignedUserId: true },
  },
} as const satisfies Prisma.SiteVisitSelect;

export type VisitDayRow = Prisma.SiteVisitGetPayload<{ select: typeof DAY_SELECT }>;

export interface SiteVisitWriteData {
  readonly enquiryId: string;
  readonly hotelId: string;
  readonly scheduledAt: Date;
  readonly attendeesText: string | null;
}

export interface SiteVisitEditPatch {
  readonly scheduledAt?: Date;
  /** Cleared when the day moves, so the client is reminded of the new one (D-265). */
  readonly clientRemindedAt?: null;
  readonly attendeesText?: string | null;
  readonly outcomeInternal?: string | null;
}

/**
 * Prisma access for site visits (api.md repository layer: queries + scoping, no business rules). Every
 * query carries `deletedAt: null`. Staff reads spread the scope the service built from the guard's
 * decision; client reads are reached only after the service has verified the enquiry is the caller's own.
 */
@Injectable()
export class SiteVisitsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: SiteVisitWriteData,
    createdBy: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<SiteVisitRow> {
    return client.siteVisit.create({
      data: { ...data, status: "proposed", createdBy },
      select: SITE_VISIT_SELECT,
    });
  }

  async findById(id: string): Promise<SiteVisitRow | null> {
    return this.prisma.siteVisit.findFirst({
      where: { id, deletedAt: null },
      select: SITE_VISIT_SELECT,
    });
  }

  async findByIdInScope(
    id: string,
    scopeWhere: Prisma.SiteVisitWhereInput,
  ): Promise<SiteVisitRow | null> {
    return this.prisma.siteVisit.findFirst({
      where: { ...scopeWhere, id, deletedAt: null },
      select: SITE_VISIT_SELECT,
    });
  }

  async listStaff(
    scopeWhere: Prisma.SiteVisitWhereInput,
    query: SiteVisitListQuery,
  ): Promise<{ rows: SiteVisitRow[]; nextCursor: string | null }> {
    return this.page({ ...scopeWhere, ...this.filters(query) }, query);
  }

  /** Visits for one enquiry (the client path, after the service verified the enquiry is the caller's). */
  async listForEnquiry(
    enquiryId: string,
    query: SiteVisitListQuery,
  ): Promise<{ rows: SiteVisitRow[]; nextCursor: string | null }> {
    return this.page({ enquiryId, ...(query.status ? { status: query.status } : {}) }, query);
  }

  /**
   * Edit guarded by the pre-read status (compare-and-swap): the row changes only if it still holds
   * `expectedStatus`, so an edit cannot land on a visit a concurrent transition has just made terminal
   * (the "terminal is read-only" invariant, enforced atomically rather than by a stale pre-read). Returns
   * the number of rows changed (0 = the visit moved underneath us).
   */
  async update(
    id: string,
    expectedStatus: SiteVisitStatus,
    patch: SiteVisitEditPatch,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const result = await client.siteVisit.updateMany({
      where: { id, status: expectedStatus },
      data: { ...patch, updatedBy: actorId },
    });
    return result.count;
  }

  /**
   * Compare-and-swap on the status: the visit moves only if it still holds `expectedStatus`, so two
   * concurrent transitions cannot both win. Returns the number of rows changed (0 = moved underneath us).
   */
  async updateStatus(
    id: string,
    expectedStatus: SiteVisitStatus,
    to: SiteVisitStatus,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const result = await client.siteVisit.updateMany({
      where: { id, status: expectedStatus },
      data: { status: to, updatedBy: actorId },
    });
    return result.count;
  }

  async updateFeedback(id: string, clientFeedback: string | null, actorId: string): Promise<void> {
    await this.prisma.siteVisit.update({
      where: { id },
      data: { clientFeedback, updatedBy: actorId },
    });
  }

  /** Those planned or made between two moments, for the team's calendar (D-341): none on a request that ended first. */
  between(reach: Prisma.SiteVisitWhereInput, from: Date, before: Date): Promise<VisitDayRow[]> {
    return this.prisma.siteVisit.findMany({
      where: {
        AND: [reach, { enquiry: { deletedAt: null, status: { not: "draft" } } }],
        scheduledAt: { gte: from, lt: before },
        OR: [
          { status: "completed" },
          { status: { in: ["proposed", "confirmed"] }, enquiry: { status: { not: "closed" } } },
        ],
        deletedAt: null,
      },
      orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
      select: DAY_SELECT,
    });
  }

  /** Confirmed visits in the window whose client has not been reminded, on a request still open (D-265). */
  async dueReminders(window: ReminderWindow): Promise<ReminderDue[]> {
    return this.prisma.siteVisit.findMany({
      where: {
        status: "confirmed",
        clientRemindedAt: null,
        deletedAt: null,
        scheduledAt: { gte: window.from, lt: window.before },
        enquiry: { deletedAt: null, status: { not: "closed" } },
      },
      select: { id: true, enquiryId: true },
    });
  }

  /** Marks the reminder sent; false when another run marked it first, or the visit is no longer on. */
  async claimReminder(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.siteVisit.updateMany({
      where: { id, status: "confirmed", clientRemindedAt: null },
      data: { clientRemindedAt: now },
    });
    return count === 1;
  }

  private filters(query: SiteVisitListQuery): Prisma.SiteVisitWhereInput {
    const where: Prisma.SiteVisitWhereInput = {};
    if (query.enquiryId) where.enquiryId = query.enquiryId;
    if (query.status) where.status = query.status;
    return where;
  }

  private async page(
    where: Prisma.SiteVisitWhereInput,
    query: SiteVisitListQuery,
  ): Promise<{ rows: SiteVisitRow[]; nextCursor: string | null }> {
    const limit = query.limit;
    const rows = await this.prisma.siteVisit.findMany({
      where: { ...where, deletedAt: null },
      orderBy: [{ scheduledAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: SITE_VISIT_SELECT,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: pageRows,
      nextCursor: hasMore ? (pageRows[pageRows.length - 1]?.id ?? null) : null,
    };
  }
}
