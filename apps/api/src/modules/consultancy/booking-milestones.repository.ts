import { Injectable } from "@nestjs/common";
import { CLIENT_BOOKING_STEPS, type BookingMilestoneListQuery } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import {
  Prisma,
  type BookingMilestoneStatus,
  type BookingMilestoneType,
} from "../../generated/prisma/client.js";
import type { ReminderDue, ReminderWindow } from "./client-reminders.window.js";

const MILESTONE_SELECT = {
  id: true,
  enquiryId: true,
  projectId: true,
  milestoneType: true,
  status: true,
  dueAt: true,
  completedAt: true,
  amount: true,
  contractId: true,
  documentId: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.BookingMilestoneSelect;

export type BookingMilestoneRow = Prisma.BookingMilestoneGetPayload<{
  select: typeof MILESTONE_SELECT;
}>;

export interface BookingMilestoneWriteData {
  readonly enquiryId: string;
  readonly projectId: string | null;
  readonly milestoneType: BookingMilestoneType;
  readonly dueAt: Date | null;
  readonly amount: string | null;
  readonly currency: string | null;
  readonly contractId: string | null;
  readonly documentId: string | null;
}

export interface BookingMilestoneEditPatch {
  /** An overdue milestone whose new due date is still to come is pending again (D-274). */
  readonly status?: "pending";
  readonly dueAt?: Date | null;
  /** Cleared when the due date moves, so the client is reminded of the new one (D-265). */
  readonly clientRemindedAt?: null;
  readonly amount?: string | null;
  readonly currency?: string | null;
}

export interface MilestoneStatusPatch {
  readonly status: BookingMilestoneStatus;
  readonly completedAt?: Date | null;
}

export interface DueMilestone {
  readonly id: string;
  readonly enquiryId: string;
  readonly milestoneType: BookingMilestoneType;
  readonly assignedUserId: string | null;
}

/**
 * Prisma access for booking milestones (api.md repository layer: queries + scoping, no business rules).
 * Every query carries `deletedAt: null`. Status writes are compare-and-swap on the expected status, so two
 * concurrent moves cannot both win; `markOverdue` is the sweep's CAS. The confirmed-guard reads are intra
 * module (booking_milestones is a Module-D table owned by the enquiry).
 */
@Injectable()
export class BookingMilestonesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: BookingMilestoneWriteData,
    createdBy: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<BookingMilestoneRow> {
    return client.bookingMilestone.create({
      data: { ...data, status: "pending", createdBy },
      select: MILESTONE_SELECT,
    });
  }

  async findById(id: string): Promise<BookingMilestoneRow | null> {
    return this.prisma.bookingMilestone.findFirst({
      where: { id, deletedAt: null },
      select: MILESTONE_SELECT,
    });
  }

  async findByIdInScope(
    id: string,
    scopeWhere: Prisma.BookingMilestoneWhereInput,
  ): Promise<BookingMilestoneRow | null> {
    return this.prisma.bookingMilestone.findFirst({
      where: { ...scopeWhere, id, deletedAt: null },
      select: MILESTONE_SELECT,
    });
  }

  async listStaff(
    scopeWhere: Prisma.BookingMilestoneWhereInput,
    query: BookingMilestoneListQuery,
  ): Promise<{ rows: BookingMilestoneRow[]; nextCursor: string | null }> {
    const byEnquiry = query.enquiryId ? { enquiryId: query.enquiryId } : {};
    return this.page({ ...scopeWhere, ...byEnquiry, ...this.filters(query) }, query);
  }

  /** Milestones for one enquiry (the client path, after the service verified the enquiry is the caller's). */
  async listForEnquiry(
    enquiryId: string,
    query: BookingMilestoneListQuery,
  ): Promise<{ rows: BookingMilestoneRow[]; nextCursor: string | null }> {
    return this.page({ enquiryId, ...this.filters(query) }, query);
  }

  /** Compare-and-swap edit: the row changes only if it still holds `expectedStatus`, so an edit cannot
   *  land on a milestone a concurrent transition has just made terminal. Returns the rows changed. */
  async update(
    id: string,
    expectedStatus: BookingMilestoneStatus,
    patch: BookingMilestoneEditPatch,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const result = await client.bookingMilestone.updateMany({
      where: { id, status: expectedStatus, deletedAt: null },
      data: { ...patch, updatedBy: actorId },
    });
    return result.count;
  }

  /** Point a milestone at its uploaded signed contract (D-132). Compare-and-swap on the status AND the
   *  current document, so two concurrent uploads cannot both win (the loser's transaction rolls back and
   *  its bytes are removed) and an upload cannot land on a milestone a transition just made terminal. */
  async attachDocument(
    id: string,
    expected: { readonly status: BookingMilestoneStatus; readonly documentId: string | null },
    documentId: string,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const result = await client.bookingMilestone.updateMany({
      where: { id, status: expected.status, documentId: expected.documentId, deletedAt: null },
      data: { documentId, updatedBy: actorId },
    });
    return result.count;
  }

  /** Compare-and-swap on the status: the milestone moves only if it still holds `expectedStatus`. */
  async updateStatus(
    id: string,
    expectedStatus: BookingMilestoneStatus,
    patch: MilestoneStatusPatch,
    actorId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const result = await client.bookingMilestone.updateMany({
      where: { id, status: expectedStatus, deletedAt: null },
      data: { ...patch, updatedBy: actorId },
    });
    return result.count;
  }

  /** The overdue sweep's CAS: a pending milestone due before `today` becomes overdue; returns whether this
   *  call won, so the sweep notifies exactly once across reruns and concurrent workers. */
  async markOverdue(
    id: string,
    today: Date,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<boolean> {
    const result = await client.bookingMilestone.updateMany({
      where: { id, status: "pending", deletedAt: null, dueAt: { not: null, lt: today } },
      data: { status: "overdue" },
    });
    return result.count === 1;
  }

  /** Pending milestones due before `today`, with the enquiry's assignee (the reminder recipient). */
  async findDueMilestones(today: Date): Promise<DueMilestone[]> {
    const rows = await this.prisma.bookingMilestone.findMany({
      where: { status: "pending", deletedAt: null, dueAt: { not: null, lt: today } },
      select: {
        id: true,
        enquiryId: true,
        milestoneType: true,
        enquiry: { select: { assignedUserId: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      enquiryId: row.enquiryId,
      milestoneType: row.milestoneType,
      assignedUserId: row.enquiry.assignedUserId,
    }));
  }

  /** The client's own pending steps due in the window, not reminded yet, on a request still open (D-265). */
  async dueReminders(window: ReminderWindow): Promise<ReminderDue[]> {
    return this.prisma.bookingMilestone.findMany({
      where: {
        status: "pending",
        milestoneType: { in: [...CLIENT_BOOKING_STEPS] },
        clientRemindedAt: null,
        deletedAt: null,
        dueAt: { gte: window.from, lt: window.before },
        enquiry: { deletedAt: null, status: { not: "closed" } },
      },
      select: { id: true, enquiryId: true },
    });
  }

  /** Marks the reminder sent; false when another run marked it first, or the step is no longer open. */
  async claimReminder(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.bookingMilestone.updateMany({
      where: { id, status: "pending", clientRemindedAt: null },
      data: { clientRemindedAt: now },
    });
    return count === 1;
  }

  /** AC-05.6 guard: a milestone of this type is completed for the enquiry. */
  async hasDoneMilestone(enquiryId: string, milestoneType: BookingMilestoneType): Promise<boolean> {
    const row = await this.prisma.bookingMilestone.findFirst({
      where: { enquiryId, milestoneType, status: "done", deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }

  /** AC-05.6 guard: a done `contract_signed` milestone with the signed contract behind it. That is either the
   *  paper uploaded to the milestone (D-132), whose id only that route sets, or the wedding's own contract with
   *  the hotel (D-324), whose id only `BookingContracts` sets, when it is signed. */
  async hasSignedContract(enquiryId: string): Promise<boolean> {
    const row = await this.prisma.bookingMilestone.findFirst({
      where: {
        enquiryId,
        milestoneType: "contract_signed",
        status: "done",
        OR: [{ documentId: { not: null } }, { contractId: { not: null } }],
        deletedAt: null,
      },
      select: { id: true },
    });
    return row !== null;
  }

  private filters(query: BookingMilestoneListQuery): Prisma.BookingMilestoneWhereInput {
    const where: Prisma.BookingMilestoneWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.milestoneType) where.milestoneType = query.milestoneType;
    return where;
  }

  private async page(
    where: Prisma.BookingMilestoneWhereInput,
    query: BookingMilestoneListQuery,
  ): Promise<{ rows: BookingMilestoneRow[]; nextCursor: string | null }> {
    const limit = query.limit;
    const rows = await this.prisma.bookingMilestone.findMany({
      where: { ...where, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: MILESTONE_SELECT,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: pageRows,
      nextCursor: hasMore ? (pageRows[pageRows.length - 1]?.id ?? null) : null,
    };
  }
}
