import { Injectable } from "@nestjs/common";
import type { GuestCall, GuestCallOutcome } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const CALL = {
  id: true,
  outcome: true,
  note: true,
  callAgainOn: true,
  calledAt: true,
  caller: { select: { id: true, name: true } },
} as const satisfies Prisma.GuestCallSelect;

type CallRow = Prisma.GuestCallGetPayload<{ select: typeof CALL }>;

export interface NewCall {
  readonly projectId: string;
  readonly familyGroupId: string;
  readonly outcome: GuestCallOutcome;
  readonly note: string | null;
  readonly callAgainOn: string | null;
  readonly calledAt: Date;
  readonly calledBy: string;
  readonly rsvpResponseId: string | null;
}

/** A household's last call, and how many there were. */
export interface LastCall {
  readonly call: GuestCall;
  readonly calledAt: Date;
  readonly tries: number;
}

const toCall = ({ calledAt, callAgainOn, caller, ...call }: CallRow): GuestCall => ({
  ...call,
  callAgainOn: callAgainOn && isoDay(callAgainOn),
  calledAt: calledAt.toISOString(),
  calledBy: caller,
});

const LAST_FIRST = [{ calledAt: "desc" }, { id: "desc" }] as const satisfies [
  Prisma.GuestCallOrderByWithRelationInput,
  Prisma.GuestCallOrderByWithRelationInput,
];

/** Queries on `guest_calls`. The caller has shown that it reaches the wedding. */
@Injectable()
export class GuestCallsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create({ callAgainOn, ...call }: NewCall, tx: Tx): Promise<GuestCall> {
    const day = callAgainOn === null ? null : storedDay(callAgainOn);
    const data = { ...call, callAgainOn: day, createdBy: call.calledBy };
    return toCall(await tx.guestCall.create({ data, select: CALL }));
  }

  /** Every call to a household, the last first. */
  async list(projectId: string, familyGroupId: string): Promise<GuestCall[]> {
    const rows = await this.prisma.guestCall.findMany({
      where: { projectId, familyGroupId, deletedAt: null },
      orderBy: [...LAST_FIRST],
      select: CALL,
    });
    return rows.map(toCall);
  }

  /** The last call to each household of a wedding that had one. */
  async lastOnes(projectId: string): Promise<ReadonlyMap<string, LastCall>> {
    const where = { projectId, deletedAt: null };
    const [rows, counts] = await Promise.all([
      this.prisma.guestCall.findMany({
        where,
        orderBy: [{ familyGroupId: "asc" }, ...LAST_FIRST],
        distinct: ["familyGroupId"],
        select: { ...CALL, familyGroupId: true },
      }),
      this.prisma.guestCall.groupBy({ by: ["familyGroupId"], where, _count: true }),
    ]);
    const tries = new Map(counts.map((each) => [each.familyGroupId, each._count]));
    return new Map(
      rows.map(({ familyGroupId, ...row }) => [
        familyGroupId,
        { call: toCall(row), calledAt: row.calledAt, tries: tries.get(familyGroupId) ?? 1 },
      ]),
    );
  }
}
