import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const CUE = {
  id: true,
  functionId: true,
  sequence: true,
  plannedStart: true,
  plannedEnd: true,
  cue: true,
  notes: true,
  ownerUserId: true,
  ownerName: true,
  owner: { select: { name: true } },
  vendorAssignmentId: true,
  assignment: { select: { vendor: { select: { name: true } } } },
  programmeItemId: true,
  status: true,
  actualStart: true,
  actualEnd: true,
  skipReason: true,
  version: true,
  createdAt: true,
} as const satisfies Prisma.RunOfShowItemSelect;

export type CueRow = Prisma.RunOfShowItemGetPayload<{ select: typeof CUE }>;

/** A cue as it is written. */
export type CueData = Pick<
  Prisma.RunOfShowItemUncheckedCreateInput,
  | "cue"
  | "plannedStart"
  | "plannedEnd"
  | "notes"
  | "ownerUserId"
  | "ownerName"
  | "vendorAssignmentId"
  | "programmeItemId"
>;
export type CuePatch = Partial<CueData> &
  Pick<
    Prisma.RunOfShowItemUncheckedUpdateInput,
    "status" | "actualStart" | "actualEnd" | "skipReason" | "deletedAt"
  >;

export interface CueCounts {
  readonly total: number;
  readonly done: number;
  readonly skipped: number;
}

/** The function a cue is of. */
export interface SheetAt {
  readonly projectId: string;
  readonly functionId: string;
}

const STANDING = { deletedAt: null } as const;
/** The clock is the order; two at the same minute stand as they were written. */
const IN_ORDER = [{ plannedStart: "asc" }, { sequence: "asc" }] as const;

/** Queries on `run_of_show_items`. The caller has shown that it reaches the wedding. */
@Injectable()
export class CuesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every cue of the wedding, function by function as the caller sorts them. */
  list(projectId: string): Promise<CueRow[]> {
    return this.prisma.runOfShowItem.findMany({
      where: { projectId, ...STANDING },
      orderBy: [...IN_ORDER],
      select: CUE,
    });
  }

  /** One function's sheet. */
  sheet({ projectId, functionId }: SheetAt, tx: Tx): Promise<CueRow[]> {
    return tx.runOfShowItem.findMany({
      where: { projectId, functionId, ...STANDING },
      orderBy: [...IN_ORDER],
      select: CUE,
    });
  }

  /** Every cue of these functions, each sheet in its order. */
  ofEach(functionIds: readonly string[]): Promise<CueRow[]> {
    return this.prisma.runOfShowItem.findMany({
      where: { functionId: { in: [...functionIds] }, ...STANDING },
      orderBy: [...IN_ORDER],
      select: CUE,
    });
  }

  /** How many cues each of these functions has, and how many are over; one without any is not there. */
  async counts(functionIds: readonly string[]): Promise<ReadonlyMap<string, CueCounts>> {
    const groups = await this.prisma.runOfShowItem.groupBy({
      by: ["functionId", "status"],
      where: { functionId: { in: [...functionIds] }, ...STANDING },
      _count: { _all: true },
    });
    const counts = new Map<string, CueCounts>();
    for (const { functionId, status, _count } of groups) {
      const { total, done, skipped } = counts.get(functionId) ?? { total: 0, done: 0, skipped: 0 };
      const count = _count._all;
      counts.set(functionId, {
        total: total + count,
        done: done + (status === "done" ? count : 0),
        skipped: skipped + (status === "skipped" ? count : 0),
      });
    }
    return counts;
  }

  /** What somebody calls at these functions and is still to come, the soonest first. */
  callsOf(
    functionIds: readonly string[],
    ownerUserId: string,
  ): Promise<(CueRow & { readonly projectId: string })[]> {
    return this.prisma.runOfShowItem.findMany({
      where: { functionId: { in: [...functionIds] }, ownerUserId, status: "pending", ...STANDING },
      orderBy: [{ plannedStart: "asc" }, { id: "asc" }],
      select: { ...CUE, projectId: true },
    });
  }

  /** What these are called; one that is gone isn't there. */
  async titles(
    projectId: string,
    ids: readonly string[],
  ): Promise<{ id: string; title: string }[]> {
    const where = { id: { in: [...ids] }, projectId, ...STANDING };
    const rows = await this.prisma.runOfShowItem.findMany({
      where,
      select: { id: true, cue: true },
    });
    return rows.map(({ id, cue }) => ({ id, title: cue }));
  }

  find(projectId: string, id: string, tx: Tx): Promise<CueRow | null> {
    return tx.runOfShowItem.findFirst({ where: { id, projectId, ...STANDING }, select: CUE });
  }

  async add(
    at: SheetAt & { readonly sequence: number },
    cue: CueData,
    createdBy: string,
    tx: Tx,
  ): Promise<string> {
    const data = { ...at, ...cue, createdBy };
    return (await tx.runOfShowItem.create({ data, select: { id: true } })).id;
  }

  /** Changes a cue and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: CuePatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.runOfShowItem.update({ where: { id }, data });
  }

  /** How many cues each function has that is still to come, after a large change of the wedding (D-327). */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly functionName: string; readonly cues: number }[]> {
    const rows = await tx.weddingFunction.findMany({
      where: {
        projectId,
        ...(functionId ? { id: functionId } : {}),
        ...STANDING,
        status: { not: "cancelled" },
        cues: { some: { ...STANDING, status: "pending" } },
      },
      orderBy: [{ functionDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      select: {
        name: true,
        _count: { select: { cues: { where: { ...STANDING, status: "pending" } } } },
      },
    });
    return rows.map(({ name, _count }) => ({ functionName: name, cues: _count.cues }));
  }
}
