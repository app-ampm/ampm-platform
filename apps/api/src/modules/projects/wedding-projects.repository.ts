import { Injectable } from "@nestjs/common";
import type { WeddingProjectListQuery } from "@ampm/core";
import type { Scope } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";

const NAMED = { select: { id: true, name: true } } as const;

/** What a list row shows. The names come through the wedding's own relations (D-063), id and name only. */
const SUMMARY_SELECT = {
  id: true,
  code: true,
  name: true,
  status: true,
  dateFrom: true,
  dateTo: true,
  datesTentative: true,
  account: NAMED,
  destination: NAMED,
  projectLead: NAMED,
} as const satisfies Prisma.WeddingProjectSelect;

const WEDDING_SELECT = {
  ...SUMMARY_SELECT,
  accountId: true,
  destinationId: true,
  primaryHotelId: true,
  primaryHotel: NAMED,
  guestEstimate: true,
  guestEstimateConfirmed: true,
  timezone: true,
  currency: true,
  primaryServiceAgreementId: true,
  projectLeadUserId: true,
  internalNotes: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.WeddingProjectSelect;

export type WeddingSummaryRow = Prisma.WeddingProjectGetPayload<{ select: typeof SUMMARY_SELECT }>;
export type WeddingRow = Prisma.WeddingProjectGetPayload<{ select: typeof WEDDING_SELECT }>;

/** What an edit may set; the account, the code and the currency are not among them. */
export type WeddingPatch = Pick<
  Prisma.WeddingProjectUncheckedUpdateInput,
  | "name"
  | "dateFrom"
  | "dateTo"
  | "datesTentative"
  | "projectLeadUserId"
  | "destinationId"
  | "primaryHotelId"
  | "guestEstimate"
  | "guestEstimateConfirmed"
  | "timezone"
  | "primaryServiceAgreementId"
  | "internalNotes"
>;

/**
 * The weddings a grant reaches (security.md: scope every query). A wedding is its own project, so the
 * membership filter `recordScope` puts on a record's `project_id` is put on the wedding's own id here.
 */
function weddingsInScope(principal: Principal, scope: Scope): Prisma.WeddingProjectWhereInput {
  const { where, isDemo, ownerId } = recordScope(principal, scope);
  return {
    deletedAt: null,
    ...(where.projectId ? { id: where.projectId } : {}),
    ...(isDemo === undefined ? {} : { isDemo }),
    ...(ownerId === undefined ? {} : { projectLeadUserId: ownerId }),
  };
}

/** Every day of a month such as "2027-02", as the weddings with a day in it are found. */
function inMonth(month: string): Prisma.WeddingProjectWhereInput {
  const [year = 0, number = 1] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, number - 1, 1));
  const last = new Date(Date.UTC(year, number, 0));
  return { dateFrom: { lte: last }, dateTo: { gte: first } };
}

function filters(query: WeddingProjectListQuery): Prisma.WeddingProjectWhereInput[] {
  const { status, leadUserId, destinationId, month, search } = query;
  const like = { contains: search ?? "", mode: "insensitive" } as const;
  return [
    status ? { status } : {},
    leadUserId ? { projectLeadUserId: leadUserId } : {},
    destinationId ? { destinationId } : {},
    month ? inMonth(month) : {},
    search ? { OR: [{ code: like }, { name: like }, { account: { name: like } }] } : {},
  ];
}

/** Queries on `wedding_projects`; the service holds the rules. */
@Injectable()
export class WeddingProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The weddings in reach, the soonest first. */
  async list(
    principal: Principal,
    scope: Scope,
    query: WeddingProjectListQuery,
  ): Promise<{ rows: WeddingSummaryRow[]; nextCursor: string | null }> {
    const found = await this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), ...filters(query)] },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: SUMMARY_SELECT,
    });
    const hasMore = found.length > query.limit;
    const rows = hasMore ? found.slice(0, query.limit) : found;
    return { rows, nextCursor: hasMore ? (rows.at(-1)?.id ?? null) : null };
  }

  find(principal: Principal, scope: Scope, id: string): Promise<WeddingRow | null> {
    return this.prisma.weddingProject.findFirst({
      where: { AND: [weddingsInScope(principal, scope), { id }] },
      select: WEDDING_SELECT,
    });
  }

  create(
    data: Prisma.WeddingProjectUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string }> {
    return tx.weddingProject.create({ data, select: { id: true } });
  }

  async update(
    id: string,
    patch: WeddingPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weddingProject.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }
}
