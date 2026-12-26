import { Injectable } from "@nestjs/common";

import type { DaySpan } from "../../calendar/calendar-ask.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type {
  FunctionReadinessStatus,
  FunctionStatus,
  Prisma,
} from "../../generated/prisma/client.js";

/**
 * A function with the words for its kind and its place, which come through its own relations (D-063). A
 * place that was since taken off its hotel, or a kind since retired, is still named.
 */
const FUNCTION_SELECT = {
  id: true,
  functionType: { select: { id: true, typeKey: true, name: true } },
  name: true,
  functionDate: true,
  startTime: true,
  endTime: true,
  venueKind: true,
  hotelVenueId: true,
  hotelVenue: {
    select: {
      id: true,
      name: true,
      capacityBanquet: true,
      capacityReception: true,
      hotel: { select: { name: true } },
    },
  },
  externalVenueId: true,
  externalVenue: { select: { id: true, name: true, capacity: true, address: true } },
  guestEstimate: true,
  theme: true,
  dressCode: true,
  status: true,
  cancelledAt: true,
  readinessStatus: true,
  wentLiveAt: true,
  endedAt: true,
  logisticsNotes: true,
  internalNotes: true,
  updatedAt: true,
  // How many lines of its programme the family reads.
  _count: {
    select: { programme: { where: { clientVisible: true, deletedAt: null } } },
  },
} as const satisfies Prisma.WeddingFunctionSelect;

export type WeddingFunctionRow = Prisma.WeddingFunctionGetPayload<{
  select: typeof FUNCTION_SELECT;
}>;

/** One on the team's calendar. */
const DAY_SELECT = {
  id: true,
  projectId: true,
  functionType: { select: { typeKey: true } },
  name: true,
  functionDate: true,
  startTime: true,
  endTime: true,
  status: true,
} as const satisfies Prisma.WeddingFunctionSelect;

type FunctionDayRow = Prisma.WeddingFunctionGetPayload<{ select: typeof DAY_SELECT }>;

/** One in a report over many weddings. */
const ON_WEDDING_SELECT = {
  id: true,
  projectId: true,
  name: true,
  functionDate: true,
  startTime: true,
  endTime: true,
  readinessStatus: true,
  wentLiveAt: true,
} as const satisfies Prisma.WeddingFunctionSelect;

export type FunctionOnWedding = Prisma.WeddingFunctionGetPayload<{
  select: typeof ON_WEDDING_SELECT;
}>;

/** What the team writes of a function, as it is stored. */
export type FunctionData = Pick<
  Prisma.WeddingFunctionUncheckedCreateInput,
  | "functionTypeId"
  | "name"
  | "functionDate"
  | "startTime"
  | "endTime"
  | "venueKind"
  | "hotelVenueId"
  | "externalVenueId"
  | "guestEstimate"
  | "theme"
  | "dressCode"
  | "logisticsNotes"
  | "internalNotes"
>;

/** A change of a function: what the team edits, or where it stands. */
type FunctionPatch = Partial<FunctionData> & {
  readonly status?: FunctionStatus;
  readonly cancelledAt?: Date | null;
  readonly deletedAt?: Date;
};

/** Where a function stands on its day, with the moments that go with it (D-419). */
export interface FunctionDayStanding {
  readonly readinessStatus: FunctionReadinessStatus;
  readonly wentLiveAt: Date | null;
  readonly endedAt: Date | null;
}

/** Queries on `functions`. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class WeddingFunctionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's functions by day, then by the time they start; those with no time yet come last. */
  list(
    projectId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<WeddingFunctionRow[]> {
    return client.weddingFunction.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [
        { functionDate: "asc" },
        { startTime: { sort: "asc", nulls: "last" } },
        { functionType: { sortOrder: "asc" } },
        { id: "asc" },
      ],
      select: FUNCTION_SELECT,
    });
  }

  /** Those that stand on some days of these weddings, by day and time, for the team's calendar (D-341). */
  between(projectIds: readonly string[], { from, to }: DaySpan): Promise<FunctionDayRow[]> {
    return this.prisma.weddingFunction.findMany({
      where: {
        projectId: { in: [...projectIds] },
        functionDate: { gte: storedDay(from), lte: storedDay(to) },
        status: { not: "cancelled" },
        deletedAt: null,
      },
      orderBy: [{ functionDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      select: DAY_SELECT,
    });
  }

  /** The first `most` that stand at some weddings, one wedding after the other, for a report (D-430). */
  onWeddings(projectIds: readonly string[], most: number): Promise<FunctionOnWedding[]> {
    return this.prisma.weddingFunction.findMany({
      where: {
        projectId: { in: [...projectIds] },
        status: { not: "cancelled" },
        deletedAt: null,
      },
      orderBy: [
        { project: { dateFrom: "asc" } },
        { projectId: "asc" },
        { functionDate: "asc" },
        { startTime: { sort: "asc", nulls: "last" } },
        { id: "asc" },
      ],
      take: most,
      select: ON_WEDDING_SELECT,
    });
  }

  /** Those of one day at some weddings, and any that still goes on from the night before. */
  today(
    projectIds: readonly string[],
    day: string,
  ): Promise<(WeddingFunctionRow & { readonly projectId: string })[]> {
    return this.prisma.weddingFunction.findMany({
      where: {
        projectId: { in: [...projectIds] },
        status: { not: "cancelled" },
        deletedAt: null,
        OR: [{ functionDate: storedDay(day) }, { wentLiveAt: { not: null }, endedAt: null }],
      },
      orderBy: [{ functionDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      select: { ...FUNCTION_SELECT, projectId: true },
    });
  }

  find(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<WeddingFunctionRow | null> {
    return tx.weddingFunction.findFirst({
      where: { id, projectId, deletedAt: null },
      select: FUNCTION_SELECT,
    });
  }

  /** What these are called, whatever became of them since. */
  async titles(
    projectId: string,
    ids: readonly string[],
  ): Promise<{ id: string; title: string }[]> {
    const where = { projectId, id: { in: [...ids] } };
    const rows = await this.prisma.weddingFunction.findMany({
      ...{ where, select: { id: true, name: true } },
    });
    return rows.map(({ id, name }) => ({ id, title: name }));
  }

  /** The names of those that still stand, in the order of the wedding: only what is held at `hotelId` when given. */
  async standing(
    projectId: string,
    hotelId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const rows = await tx.weddingFunction.findMany({
      where: {
        projectId,
        status: { not: "cancelled" },
        deletedAt: null,
        ...(hotelId && { hotelVenue: { hotelId } }),
      },
      orderBy: [{ functionDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      select: { name: true },
    });
    return rows.map(({ name }) => name);
  }

  create(
    projectId: string,
    data: FunctionData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<WeddingFunctionRow> {
    return tx.weddingFunction.create({
      data: { ...data, projectId, createdBy: actorId },
      select: FUNCTION_SELECT,
    });
  }

  update(
    id: string,
    patch: FunctionPatch,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<WeddingFunctionRow> {
    return tx.weddingFunction.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: FUNCTION_SELECT,
    });
  }

  /** How ready it is, as its checks have it (module F, D-401). */
  async setReadiness(
    id: string,
    readinessStatus: FunctionReadinessStatus,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weddingFunction.update({ where: { id }, data: { readinessStatus } });
  }

  /** Where it was moved on the day, with who moved it (D-419). */
  async setDay(
    id: string,
    standing: FunctionDayStanding,
    updatedBy: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weddingFunction.update({ where: { id }, data: { ...standing, updatedBy } });
  }
}
