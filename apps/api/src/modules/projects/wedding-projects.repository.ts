import { Injectable } from "@nestjs/common";
import {
  WEDDING_VIEW_STATUSES,
  type WeddingProjectCounts,
  type WeddingProjectListQuery,
  type WeddingProjectView,
} from "@ampm/core";
import type { Scope } from "@ampm/policy";

import { OPEN_CHANGE } from "../../db/open-changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import type { WeddingState } from "../../policy/wedding-state.js";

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
  changes: { where: OPEN_CHANGE, select: { kind: true } },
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
  onHoldReason: true,
  onHoldClientMessage: true,
  statusBeforeHold: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.WeddingProjectSelect;

/** What a wedding's own family is told of it, and what decides whether they still read it. */
const CLIENT_SELECT = {
  id: true,
  code: true,
  name: true,
  status: true,
  onHoldClientMessage: true,
  dateFrom: true,
  dateTo: true,
  datesTentative: true,
  destination: NAMED,
  primaryHotel: NAMED,
  guestEstimate: true,
  guestEstimateConfirmed: true,
  clientAccessUntil: true,
  archivedAt: true,
} as const satisfies Prisma.WeddingProjectSelect;

export type WeddingSummaryRow = Prisma.WeddingProjectGetPayload<{ select: typeof SUMMARY_SELECT }>;
export type WeddingRow = Prisma.WeddingProjectGetPayload<{ select: typeof WEDDING_SELECT }>;

/** A wedding AMPM is working on now, by its name and its days. */
export type WeddingInHand = Pick<WeddingRow, "id" | "name" | "dateFrom" | "dateTo">;

/** One on the team's calendar: it is over once it is closed. */
export type WeddingOnCalendar = WeddingInHand & Pick<WeddingRow, "status">;

export type ClientWeddingRow = Prisma.WeddingProjectGetPayload<{ select: typeof CLIENT_SELECT }>;

/** A status, with what a hold keeps beside it: all of it while on hold, none of it otherwise. */
export type WeddingStanding = Pick<
  WeddingRow,
  "status" | "onHoldReason" | "onHoldClientMessage" | "statusBeforeHold"
>;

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

const inView = (view: WeddingProjectView): Prisma.WeddingProjectWhereInput => ({
  status: { in: [...WEDDING_VIEW_STATUSES[view]] },
});

/** The words are in the wedding's code or name, or in its client's or its destination's. */
function named(search: string): Prisma.WeddingProjectWhereInput {
  const like = { contains: search, mode: "insensitive" } as const;
  return {
    OR: [
      { code: like },
      { name: like },
      { account: { name: like } },
      { destination: { name: like } },
    ],
  };
}

function filters(query: WeddingProjectListQuery): Prisma.WeddingProjectWhereInput[] {
  const { view, status, leadUserId, destinationId, month, search } = query;
  return [
    view ? inView(view) : {},
    status ? { status } : {},
    leadUserId ? { projectLeadUserId: leadUserId } : {},
    destinationId ? { destinationId } : {},
    month ? inMonth(month) : {},
    search ? named(search) : {},
  ];
}

/** Queries on `wedding_projects`; the service holds the rules. */
@Injectable()
export class WeddingProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The weddings in reach, the soonest first; those that are over, the latest first. */
  async list(
    principal: Principal,
    scope: Scope,
    query: WeddingProjectListQuery,
  ): Promise<{ rows: WeddingSummaryRow[]; nextCursor: string | null }> {
    const order = query.view === "finished" ? "desc" : "asc";
    const found = await this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), ...filters(query)] },
      orderBy: [{ dateFrom: order }, { id: order }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: SUMMARY_SELECT,
    });
    const hasMore = found.length > query.limit;
    const rows = hasMore ? found.slice(0, query.limit) : found;
    return { rows, nextCursor: hasMore ? (rows.at(-1)?.id ?? null) : null };
  }

  /** How many of the weddings in reach each view holds; `mine` are led by `leadUserId`. */
  async counts(
    principal: Principal,
    scope: Scope,
    leadUserId: string,
  ): Promise<WeddingProjectCounts> {
    const count = (...where: Prisma.WeddingProjectWhereInput[]) =>
      this.prisma.weddingProject.count({
        where: { AND: [weddingsInScope(principal, scope), ...where] },
      });
    const [comingUp, mine, closing, finished] = await Promise.all([
      count(inView("coming_up")),
      count(inView("coming_up"), { projectLeadUserId: leadUserId }),
      count(inView("closing")),
      count(inView("finished")),
    ]);
    return { comingUp, mine, closing, finished };
  }

  find(principal: Principal, scope: Scope, id: string): Promise<WeddingRow | null> {
    return this.prisma.weddingProject.findFirst({
      where: { AND: [weddingsInScope(principal, scope), { id }] },
      select: WEDDING_SELECT,
    });
  }

  /** The weddings in reach that are not over yet, by name, the soonest first. */
  async openNames(principal: Principal, scope: Scope): Promise<{ id: string; name: string }[]> {
    return this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), { status: { not: "closed" } }] },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      ...NAMED,
    });
  }

  /** Those in reach that are neither on hold nor closed, with their days, the soonest first. */
  inHand(principal: Principal, scope: Scope): Promise<WeddingInHand[]> {
    return this.prisma.weddingProject.findMany({
      where: {
        AND: [weddingsInScope(principal, scope), { status: { notIn: ["on_hold", "closed"] } }],
      },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: { id: true, name: true, dateFrom: true, dateTo: true },
    });
  }

  /** Those in reach that are not on hold, over or not, for the team's calendar (D-341). */
  onCalendar(principal: Principal, scope: Scope): Promise<WeddingOnCalendar[]> {
    return this.prisma.weddingProject.findMany({
      where: { AND: [weddingsInScope(principal, scope), { status: { not: "on_hold" } }] },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: { id: true, name: true, dateFrom: true, dateTo: true, status: true },
    });
  }

  /**
   * The weddings a client is on, the soonest first. A demo user is on none: every prospect reads the sample
   * wedding, and no real one (A-28, D-316).
   */
  forClient(principal: Principal): Promise<ClientWeddingRow[]> {
    const sample = { isDemo: true, deletedAt: null };
    return this.prisma.weddingProject.findMany({
      where: principal.type === "demo" ? sample : weddingsInScope(principal, "assigned"),
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: CLIENT_SELECT,
    });
  }

  /** A client account's weddings, and what decides whether its family still reads them. */
  ofAccount(
    accountId: string,
  ): Promise<(WeddingState & { readonly id: string; readonly name: string })[]> {
    return this.prisma.weddingProject.findMany({
      where: { accountId, deletedAt: null, isDemo: false },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: { id: true, name: true, status: true, clientAccessUntil: true, archivedAt: true },
    });
  }

  create(
    data: Prisma.WeddingProjectUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string }> {
    return tx.weddingProject.create({ data, select: { id: true } });
  }

  /** The wedding's days as the transaction has them. */
  daysOf(
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<Pick<WeddingRow, "dateFrom" | "dateTo" | "datesTentative">> {
    return tx.weddingProject.findUniqueOrThrow({
      where: { id },
      select: { dateFrom: true, dateTo: true, datesTentative: true },
    });
  }

  async update(
    id: string,
    patch: WeddingPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weddingProject.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }

  /** Moves a wedding on from where it was read: 0 when it has moved since, and nothing is written. */
  async moveFrom(
    { id, status }: Pick<WeddingRow, "id" | "status">,
    to: WeddingStanding,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.weddingProject.updateMany({
      where: { id, status, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count;
  }
}
