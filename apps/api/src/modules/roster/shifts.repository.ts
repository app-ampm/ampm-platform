import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const SHIFT = {
  id: true,
  functionId: true,
  userId: true,
  user: { select: { name: true } },
  onSiteRole: true,
  shiftStart: true,
  shiftEnd: true,
  status: true,
  notes: true,
  toldAt: true,
  onDutyAt: true,
  offDutyAt: true,
  version: true,
} as const satisfies Prisma.StaffAssignmentSelect;

const ON_CALENDAR = {
  id: true,
  projectId: true,
  onSiteRole: true,
  shiftStart: true,
  shiftEnd: true,
  weddingFunction: { select: { name: true } },
} as const satisfies Prisma.StaffAssignmentSelect;

export type ShiftOnCalendar = Prisma.StaffAssignmentGetPayload<{ select: typeof ON_CALENDAR }>;
export type ShiftRow = Prisma.StaffAssignmentGetPayload<{ select: typeof SHIFT }>;

/** A shift as it is written. */
export type ShiftData = Pick<
  Prisma.StaffAssignmentUncheckedCreateInput,
  "functionId" | "userId" | "onSiteRole" | "shiftStart" | "shiftEnd" | "notes"
>;
export type ShiftPatch = Partial<ShiftData> &
  Pick<Prisma.StaffAssignmentUncheckedUpdateInput, "status" | "onDutyAt" | "offDutyAt">;

/** Somebody's time at a wedding, and nothing else of it. */
export type TimeRow = Pick<ShiftRow, "userId" | "shiftStart" | "shiftEnd">;

const STANDING = { deletedAt: null } as const;
/** One that was taken off counts for as long as whoever was on it has not heard so. */
const ON_THE_ROSTER = {
  ...STANDING,
  OR: [{ status: { not: "cancelled" } }, { toldAt: { not: null } }],
} as const satisfies Prisma.StaffAssignmentWhereInput;
/** Something of it is new to whoever is on it. */
const TO_TELL = {
  ...STANDING,
  OR: [{ status: "planned" }, { status: "cancelled", toldAt: { not: null } }],
} as const satisfies Prisma.StaffAssignmentWhereInput;
/** What whoever is on it knows of: it was sent once, and they were not taken off since. */
const KNOWN_TO_THEM = {
  ...STANDING,
  status: { not: "cancelled" },
  OR: [{ status: { not: "planned" } }, { toldAt: { not: null } }],
} as const satisfies Prisma.StaffAssignmentWhereInput;
const IN_ORDER = [{ shiftStart: "asc" }, { shiftEnd: "asc" }, { id: "asc" }] as const;

/** Queries on `staff_assignments`. The caller has shown that it reaches the wedding. */
@Injectable()
export class ShiftsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every shift of the wedding. */
  list(projectId: string): Promise<ShiftRow[]> {
    const where = { projectId, ...ON_THE_ROSTER };
    return this.prisma.staffAssignment.findMany({ where, orderBy: [...IN_ORDER], select: SHIFT });
  }

  /** Somebody's own shifts at the wedding, once they know of them. */
  own(projectId: string, userId: string): Promise<ShiftRow[]> {
    const where = { projectId, userId, ...KNOWN_TO_THEM };
    return this.prisma.staffAssignment.findMany({ where, orderBy: [...IN_ORDER], select: SHIFT });
  }

  /** The same at some weddings, of those that start within some days. */
  ownBetween(
    projectIds: readonly string[],
    userId: string,
    { from, to }: { readonly from: Date; readonly to: Date },
  ): Promise<ShiftOnCalendar[]> {
    const where = {
      projectId: { in: [...projectIds] },
      userId,
      ...KNOWN_TO_THEM,
      shiftStart: { gte: from, lt: to },
    };
    return this.prisma.staffAssignment.findMany({
      where,
      orderBy: [...IN_ORDER],
      select: ON_CALENDAR,
    });
  }

  /** Somebody's own at some weddings that touch these hours, and any they are still on. */
  ownDuring(
    projectIds: readonly string[],
    userId: string,
    { from, to }: { readonly from: Date; readonly to: Date },
  ): Promise<(ShiftRow & { readonly projectId: string })[]> {
    return this.prisma.staffAssignment.findMany({
      where: {
        projectId: { in: [...projectIds] },
        userId,
        AND: [
          KNOWN_TO_THEM,
          { OR: [{ shiftStart: { lt: to }, shiftEnd: { gt: from } }, { status: "on_duty" }] },
        ],
      },
      orderBy: [...IN_ORDER],
      select: { ...SHIFT, projectId: true },
    });
  }

  /** What these are called: whoever is on them. */
  async titles(
    projectId: string,
    ids: readonly string[],
  ): Promise<{ id: string; title: string }[]> {
    const rows = await this.prisma.staffAssignment.findMany({
      where: { id: { in: [...ids] }, projectId, ...STANDING },
      select: { id: true, user: { select: { name: true } } },
    });
    return rows.map(({ id, user }) => ({ id, title: user.name }));
  }

  /** When these people are at other weddings, within some days. */
  elsewhere(
    projectId: string,
    userIds: readonly string[],
    { from, to }: { readonly from: Date; readonly to: Date },
  ): Promise<TimeRow[]> {
    return this.prisma.staffAssignment.findMany({
      where: {
        projectId: { not: projectId },
        userId: { in: [...userIds] },
        ...STANDING,
        status: { not: "cancelled" },
        shiftStart: { lt: to },
        shiftEnd: { gt: from },
        project: STANDING,
      },
      orderBy: [...IN_ORDER],
      select: { userId: true, shiftStart: true, shiftEnd: true },
    });
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.staffAssignment.count({ where: { projectId, ...ON_THE_ROSTER } });
  }

  find(projectId: string, id: string, tx: Tx): Promise<ShiftRow | null> {
    return tx.staffAssignment.findFirst({ where: { id, projectId, ...STANDING }, select: SHIFT });
  }

  async add(projectId: string, shift: ShiftData, createdBy: string, tx: Tx): Promise<string> {
    const data = { projectId, ...shift, createdBy };
    return (await tx.staffAssignment.create({ data, select: { id: true } })).id;
  }

  /** Changes a shift and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: ShiftPatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.staffAssignment.update({ where: { id }, data });
  }

  /** The shifts whose people have something new to hear. */
  toTell(projectId: string, tx: Tx): Promise<ShiftRow[]> {
    return tx.staffAssignment.findMany({ where: { projectId, ...TO_TELL }, select: SHIFT });
  }

  /**
   * Marks everybody as told. No version goes up: whoever is on a shift changes nothing by hearing of it, and a phone
   * that saw it before may still say that they are there.
   */
  async told(projectId: string, toldAt: Date, tx: Tx): Promise<void> {
    const off = { projectId, ...STANDING, status: "cancelled" } as const;
    await tx.staffAssignment.updateMany({ where: off, data: { toldAt: null } });
    const waiting = { projectId, ...STANDING, status: "planned" } as const;
    const data = { status: "confirmed", toldAt } as const;
    await tx.staffAssignment.updateMany({ where: waiting, data });
  }

  /** The shifts that are still to come, by the name of their function, after a large change of the wedding (D-327). */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly functionName: string | null; readonly shifts: number }[]> {
    const rows = await tx.staffAssignment.groupBy({
      by: ["functionId"],
      where: {
        projectId,
        ...(functionId ? { functionId } : {}),
        ...STANDING,
        status: { in: ["planned", "confirmed"] },
      },
      _count: true,
    });
    const functions = await tx.weddingFunction.findMany({
      where: {
        projectId,
        id: { in: rows.flatMap((row) => row.functionId ?? []) },
        ...STANDING,
        status: { not: "cancelled" },
      },
      orderBy: [{ functionDate: "asc" }, { startTime: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
    const countOf = (id: string | null): number =>
      rows.find((row) => row.functionId === id)?._count ?? 0;
    const atNone = countOf(null);
    return [
      ...functions.map(({ id, name }) => ({ functionName: name, shifts: countOf(id) })),
      ...(atNone > 0 ? [{ functionName: null, shifts: atNone }] : []),
    ];
  }
}
