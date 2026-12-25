import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { GuestPlace, StoredPlace } from "./guest-places.js";
import { STANDING } from "./guest-reach.js";

type Tx = Prisma.TransactionClient;

/** A wedding's function, as a form offers it. */
export interface StandingFunction {
  readonly id: string;
  readonly name: string;
  readonly functionDate: Date;
  readonly startTime: Date | null;
  readonly functionType: { readonly typeKey: string };
}

const SOONEST_FIRST = [
  { functionDate: "asc" },
  { startTime: { sort: "asc", nulls: "last" } },
  { id: "asc" },
] as const satisfies Prisma.WeddingFunctionOrderByWithRelationInput[];
const NAMED = {
  id: true,
  name: true,
  functionDate: true,
  startTime: true,
  functionType: { select: { typeKey: true } },
} as const satisfies Prisma.WeddingFunctionSelect;

/** Far below the most values one statement takes. */
const ROWS_AT_ONCE = 1_000;

function inParts<T>(rows: readonly T[]): T[][] {
  const parts: T[][] = [];
  for (let at = 0; at < rows.length; at += ROWS_AT_ONCE)
    parts.push(rows.slice(at, at + ROWS_AT_ONCE));
  return parts;
}

/** Who is asked to which function (`guest_function_attendance`), many at a time. */
@Injectable()
export class GuestInvitesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The functions guests can still come to, the soonest first. */
  functions(projectId: string, tx: Tx = this.prisma): Promise<StandingFunction[]> {
    return tx.weddingFunction.findMany({
      where: { projectId, ...STANDING },
      orderBy: [...SOONEST_FIRST],
      select: NAMED,
    });
  }

  /** The same over several weddings, one wedding after the other, those that begin first before the others. */
  onWeddings(
    projectIds: readonly string[],
    most: number,
  ): Promise<(StandingFunction & { readonly projectId: string })[]> {
    return this.prisma.weddingFunction.findMany({
      where: { projectId: { in: [...projectIds] }, ...STANDING },
      orderBy: [{ project: { dateFrom: "asc" } }, { projectId: "asc" }, ...SOONEST_FIRST],
      take: most,
      select: { ...NAMED, projectId: true },
    });
  }

  /** The guests on a wedding's list among these, in one order. */
  async chosen(projectId: string, which: Prisma.GuestWhereInput, tx: Tx): Promise<string[]> {
    const rows = await tx.guest.findMany({
      where: { AND: [{ projectId, deletedAt: null }, which] },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  /** Everybody's place on these functions, taken off ones among them. */
  places(projectId: string, functionIds: readonly string[], tx: Tx): Promise<StoredPlace[]> {
    return tx.guestFunctionAttendance.findMany({
      where: { projectId, functionId: { in: [...functionIds] }, deletedAt: null },
      select: { id: true, guestId: true, functionId: true, isInvited: true },
    });
  }

  async add(projectId: string, places: readonly GuestPlace[], actorId: string, tx: Tx) {
    for (const part of inParts(places)) {
      await tx.guestFunctionAttendance.createMany({
        data: part.map((place) => ({ ...place, projectId, createdBy: actorId })),
      });
    }
  }

  async setInvited(ids: readonly string[], isInvited: boolean, actorId: string, tx: Tx) {
    for (const part of inParts(ids)) {
      await tx.guestFunctionAttendance.updateMany({
        where: { id: { in: part } },
        data: { isInvited, updatedBy: actorId },
      });
    }
  }
}
