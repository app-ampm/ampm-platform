import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { STANDING } from "../guest-reach.js";
import { EVERY_ANSWER } from "../who-comes.js";

type Tx = Prisma.TransactionClient;

/** On the list, or erased from it since: a number still counts whoever it was (AC-27.2, as in `COUNTED`). */
const COUNTED = {
  OR: [{ deletedAt: null }, { erasedAt: { not: null } }],
} as const satisfies Prisma.GuestWhereInput;

const HOME = {
  id: true,
  name: true,
  side: true,
  guests: {
    where: { deletedAt: null },
    orderBy: [{ isGroupPrimary: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      salutation: true,
      firstName: true,
      lastName: true,
      ageBand: true,
      age: true,
      dietaryPreference: true,
      attendance: { where: EVERY_ANSWER, select: { functionId: true, status: true } },
    },
  },
} as const satisfies Prisma.FamilyGroupSelect;

export type HomeRow = Prisma.FamilyGroupGetPayload<{ select: typeof HOME }>;

const INSIDE = {
  functionId: true,
  guestId: true,
  cameAt: true,
  checker: { select: { name: true } },
} as const satisfies Prisma.FunctionCheckInSelect;

export type InsideRow = Prisma.FunctionCheckInGetPayload<{ select: typeof INSIDE }>;

/** Some guests at one function. */
export interface GuestsAt {
  readonly projectId: string;
  readonly functionId: string;
  readonly guestIds: readonly string[];
}

/** Queries on `function_check_ins`, and on whom a function expects. The caller has shown that it reaches the wedding. */
@Injectable()
export class CheckInsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Who said that they come, for each function or for one. */
  expected(
    projectId: string,
    functionId?: string,
  ): Promise<{ functionId: string; guestId: string }[]> {
    return this.prisma.guestFunctionAttendance.findMany({
      where: {
        ...EVERY_ANSWER,
        ...{ projectId, status: "attending", guest: COUNTED },
        ...(functionId === undefined ? {} : { functionId }),
      },
      orderBy: { id: "asc" },
      select: { functionId: true, guestId: true },
    });
  }

  /** Who is in, in the order they came. */
  inside(projectId: string, functionId?: string): Promise<InsideRow[]> {
    return this.prisma.functionCheckIn.findMany({
      where: {
        ...{ projectId, deletedAt: null, guest: COUNTED, weddingFunction: STANDING },
        ...(functionId === undefined ? {} : { functionId }),
      },
      orderBy: [{ cameAt: "asc" }, { id: "asc" }],
      select: INSIDE,
    });
  }

  /** Everybody on the list, by household, by name. */
  homes(projectId: string): Promise<HomeRow[]> {
    return this.prisma.familyGroup.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: HOME,
    });
  }

  /** How many of these are on the wedding's list. */
  countOnList({ projectId, guestIds }: Omit<GuestsAt, "functionId">, tx: Tx): Promise<number> {
    return tx.guest.count({ where: { projectId, id: { in: [...guestIds] }, deletedAt: null } });
  }

  /** Which of these are in. */
  async insideOf({ functionId, guestIds }: GuestsAt, tx: Tx): Promise<ReadonlySet<string>> {
    const rows = await tx.functionCheckIn.findMany({
      where: { functionId, guestId: { in: [...guestIds] }, deletedAt: null },
      select: { guestId: true },
    });
    return new Set(rows.map(({ guestId }) => guestId));
  }

  async putIn(
    { guestIds, ...at }: GuestsAt,
    { by: checkedInBy, at: cameAt }: { readonly by: string; readonly at: Date },
    tx: Tx,
  ): Promise<void> {
    const data = guestIds.map((guestId) => ({ ...at, guestId, cameAt, checkedInBy }));
    await tx.functionCheckIn.createMany({ data });
  }

  async takeOut({ functionId, guestIds }: GuestsAt, by: string, tx: Tx): Promise<void> {
    await tx.functionCheckIn.updateMany({
      where: { functionId, guestId: { in: [...guestIds] }, deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: by },
    });
  }
}
