import { Injectable } from "@nestjs/common";
import {
  ACCESS_HELP_SOURCE_KEY,
  SELF_REACHED_LEAD_STATUSES,
  type ContactPreference,
  type ContactProof,
  type LeadStatus,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { leadListWhere, type LeadListFilters } from "./lead-list-filters.js";
import { LEAD_WITH_JOINS, toLeadRow, type LeadRow } from "./lead-row.js";

export interface LeadWriteData {
  readonly sourceId: string;
  readonly status: LeadStatus;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly contactPreference: ContactPreference | null;
  readonly tentativeDateFrom: Date | null;
  readonly tentativeDateTo: Date | null;
  readonly destinationId: string | null;
  readonly destinationText: string | null;
  readonly guestEstimate: number | null;
  readonly requirements: string | null;
  readonly consentMarketing: boolean;
  readonly consentAt: Date | null;
  readonly consentNoticeVersion: string | null;
  readonly requestedDemo: boolean;
  readonly ownerUserId: string | null;
  readonly duplicateOfLeadId: string | null;
  readonly createdBy: string | null;
}

/** The mutable subset an update may set; `undefined` leaves a column unchanged, `null` clears it. */
export interface LeadUpdatePatch {
  name?: string;
  email?: string | null;
  phone?: string | null;
  contactPreference?: ContactPreference | null;
  tentativeDateFrom?: Date | null;
  tentativeDateTo?: Date | null;
  destinationId?: string | null;
  destinationText?: string | null;
  guestEstimate?: number | null;
  requirements?: string | null;
  contactConfirmedAt?: Date | null;
  contactConfirmedBy?: ContactProof | null;
  status?: LeadStatus;
  ownerUserId?: string | null;
  closedReason?: string;
  closedAt?: Date;
  convertedAccountId?: string;
  convertedAt?: Date;
  duplicateOfLeadId?: string;
}

export interface LeadSourceRef {
  readonly id: string;
  readonly sourceKey: string;
  readonly name: string;
}

export interface FunnelCounts {
  readonly total: number;
  readonly byStatus: { status: LeadStatus; count: number }[];
  readonly bySource: { sourceKey: string; name: string; count: number }[];
}

@Injectable()
export class LeadsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActiveSourceByKey(key: string): Promise<LeadSourceRef | null> {
    return this.prisma.leadSource.findFirst({
      where: { sourceKey: key, isActive: true, deletedAt: null },
      select: { id: true, sourceKey: true, name: true },
    });
  }

  async create(
    data: LeadWriteData,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<string> {
    const lead = await client.lead.create({ data, select: { id: true } });
    return lead.id;
  }

  /**
   * What someone corrects on the website form they just sent (D-442): the whole lead, as if sent once. False when somebody
   * at AMPM has taken it up meanwhile.
   */
  async rewrite(
    id: string,
    data: LeadWriteData,
    client: Prisma.TransactionClient,
  ): Promise<boolean> {
    const where = { id, status: "new", ownerUserId: null, deletedAt: null } as const;
    const { count } = await client.lead.updateMany({ where, data });
    return count === 1;
  }

  async findById(
    id: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<LeadRow | null> {
    const lead = await client.lead.findFirst({
      where: { id, deletedAt: null, erasedAt: null },
      ...LEAD_WITH_JOINS,
    });
    return lead ? toLeadRow(lead) : null;
  }

  /**
   * Leads still at New or in a demo they opened by themselves that nobody has taken (D-442), and those of them created since
   * `since` (the staff dashboard, D-233).
   */
  async countNew(since: Date): Promise<{ new: number; newThisWeek: number }> {
    const fresh: Prisma.LeadWhereInput = {
      deletedAt: null,
      OR: [
        { status: "new" },
        { ownerUserId: null, status: { in: [...SELF_REACHED_LEAD_STATUSES] } },
      ],
    };
    const [all, recent] = await Promise.all([
      this.prisma.lead.count({ where: fresh }),
      this.prisma.lead.count({ where: { ...fresh, createdAt: { gte: since } } }),
    ]);
    return { new: all, newThisWeek: recent };
  }

  async list(
    filters: LeadListFilters,
    limit: number,
    cursor?: string,
  ): Promise<{ rows: LeadRow[]; nextCursor: string | null }> {
    const where = leadListWhere(filters);
    const leads = await this.prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      ...LEAD_WITH_JOINS,
    });
    const hasMore = leads.length > limit;
    const rows = (hasMore ? leads.slice(0, limit) : leads).map(toLeadRow);
    return { rows, nextCursor: hasMore ? rows[rows.length - 1]!.id : null };
  }

  /** The active lead sources, by name: the New lead form's and the filter's choices (D-234). */
  async activeSources(): Promise<{ sourceKey: string; name: string }[]> {
    return this.prisma.leadSource.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: { name: "asc" },
      select: { sourceKey: true, name: true },
    });
  }

  /** The earliest existing non-deleted lead that shares the email or phone, oldest first (AC-01.6), but this one. */
  async findDuplicateId(
    contact: { email: string | null; phone: string | null },
    exceptId?: string,
  ): Promise<string | null> {
    const or: Prisma.LeadWhereInput[] = [];
    if (contact.email) or.push({ email: contact.email });
    if (contact.phone) or.push({ phone: contact.phone });
    if (or.length === 0) return null;
    const match = await this.prisma.lead.findFirst({
      where: { deletedAt: null, OR: or, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    return match ? match.id : null;
  }

  async update(
    id: string,
    patch: LeadUpdatePatch,
    updatedBy: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<void> {
    await client.lead.update({ where: { id }, data: { ...patch, updatedBy } });
  }

  /** The live leads among these ids, with their status and owner (bulk assign, D-234). */
  findOwnership(
    ids: readonly string[],
  ): Promise<{ id: string; name: string; status: LeadStatus; ownerUserId: string | null }[]> {
    return this.prisma.lead.findMany({
      where: { id: { in: [...ids] }, deletedAt: null },
      select: { id: true, name: true, status: true, ownerUserId: true },
    });
  }

  /** Gives every one of these leads the same owner, or none; runs inside the bulk-assign transaction. */
  async assignMany(
    ids: readonly string[],
    ownerUserId: string | null,
    updatedBy: string,
    client: Prisma.TransactionClient,
  ): Promise<number> {
    const result = await client.lead.updateMany({
      where: { id: { in: [...ids] }, deletedAt: null },
      data: { ownerUserId, updatedBy },
    });
    return result.count;
  }

  /** True when the user is a live, active staff member — the only principal a lead may be owned by (C4). */
  async isActiveStaff(userId: string): Promise<boolean> {
    const count = await this.prisma.user.count({
      where: { id: userId, userType: "staff", status: "active", deletedAt: null },
    });
    return count > 0;
  }

  /** Closes the duplicate as `merged`, pointing it at the survivor; runs inside the merge transaction. */
  closeAsDuplicate(
    duplicateId: string,
    survivorId: string,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<unknown> {
    return client.lead.update({
      where: { id: duplicateId },
      data: {
        status: "closed",
        closedReason: "merged",
        closedAt: new Date(),
        duplicateOfLeadId: survivorId,
        updatedBy: actorId,
      },
    });
  }

  /** Mark a lead converted and point it at its new account; runs inside the convert transaction (8.2).
   *  The lead is read-only afterwards (the service guards every mutator on `status === "converted"`). */
  markConverted(
    leadId: string,
    accountId: string,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<unknown> {
    return client.lead.update({
      where: { id: leadId },
      data: {
        status: "converted",
        convertedAccountId: accountId,
        convertedAt: new Date(),
        updatedBy: actorId,
      },
    });
  }

  async salesRecipientIds(): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        status: "active",
        deletedAt: null,
        roles: { some: { role: { roleKey: "sales" } } },
      },
      select: { id: true },
    });
    return users.map((user) => user.id);
  }

  /** The lead funnel; access-help leads are left out, being people who cannot sign in (D-230). */
  async funnel(from: Date | null, to: Date | null): Promise<FunnelCounts> {
    const where: Prisma.LeadWhereInput = {
      deletedAt: null,
      source: { sourceKey: { not: ACCESS_HELP_SOURCE_KEY } },
    };
    if (from || to) {
      // The window is whole UTC days: `to` is inclusive, so filter strictly before the day after it,
      // never with `lte` on its midnight (a wedding-time-zone funnel is a later refinement).
      const dayAfterTo = to ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : null;
      where.createdAt = {
        ...(from ? { gte: from } : {}),
        ...(dayAfterTo ? { lt: dayAfterTo } : {}),
      };
    }
    const [byStatusRaw, bySourceRaw, sources] = await Promise.all([
      this.prisma.lead.groupBy({ by: ["status"], where, _count: { _all: true } }),
      this.prisma.lead.groupBy({ by: ["sourceId"], where, _count: { _all: true } }),
      this.prisma.leadSource.findMany({ select: { id: true, sourceKey: true, name: true } }),
    ]);
    const sourceById = new Map(sources.map((s) => [s.id, s]));
    const byStatus = byStatusRaw.map((row) => ({ status: row.status, count: row._count._all }));
    const bySource = bySourceRaw.map((row) => {
      const ref = sourceById.get(row.sourceId);
      return {
        sourceKey: ref ? ref.sourceKey : "unknown",
        name: ref ? ref.name : "Unknown",
        count: row._count._all,
      };
    });
    const total = byStatus.reduce((sum, row) => sum + row.count, 0);
    return { total, byStatus, bySource };
  }
}
