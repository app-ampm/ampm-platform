import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { PhoneChangeKind } from "@ampm/core";

/** More of them than anybody looks through on a wedding's day. */
const AT_ONCE = 100;

const DECIDED = { id: true, userId: true, outcome: true, message: true } as const;
export type DecidedChange = Prisma.PhoneChangeGetPayload<{ select: typeof DECIDED }>;

const NOT_TAKEN = {
  ...{ id: true, kind: true, recordId: true, happenedAt: true, createdAt: true },
  ...{ outcome: true, stands: true, message: true, request: true },
  user: { select: { id: true, name: true } },
} as const satisfies Prisma.PhoneChangeSelect;
type StoredRow = Prisma.PhoneChangeGetPayload<{ select: typeof NOT_TAKEN }>;
/** One that wasn't taken, of a kind this version knows. */
export type NotTakenRow = Omit<StoredRow, "kind"> & { readonly kind: PhoneChangeKind };

/** Who looked at one, and when. */
type Look = Required<Pick<Prisma.PhoneChangeUncheckedUpdateManyInput, "lookedAt" | "lookedBy">>;

/** Queries on `phone_changes`: what became of the changes phones sent (D-413). */
@Injectable()
export class PhoneChangesRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string): Promise<DecidedChange | null> {
    return this.prisma.phoneChange.findUnique({ where: { id }, select: DECIDED });
  }

  /** Writes down what became of one; whether nobody had yet. The same one sent twice at once waits for the first. */
  async add(
    row: Prisma.PhoneChangeCreateManyInput,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    const { count } = await tx.phoneChange.createMany({ data: [row], skipDuplicates: true });
    return count > 0;
  }

  /** What of these kinds wasn't taken of a wedding's and nobody has looked at yet, the newest first. */
  notLookedAt(projectId: string, kinds: readonly PhoneChangeKind[]): Promise<StoredRow[]> {
    return this.prisma.phoneChange.findMany({
      where: { projectId, kind: { in: [...kinds] }, outcome: { not: "applied" }, lookedAt: null },
      orderBy: [{ happenedAt: "desc" }, { id: "desc" }],
      take: AT_ONCE,
      select: NOT_TAKEN,
    });
  }

  /** Whether one is a wedding's, of these kinds, and wasn't taken. */
  async isOf(projectId: string, id: string, kinds: readonly PhoneChangeKind[]): Promise<boolean> {
    const kind = { in: [...kinds] };
    const where = { id, projectId, kind, outcome: { not: "applied" } } as const;
    return (await this.prisma.phoneChange.count({ where })) > 0;
  }

  /** Lets one go; whether nobody had yet. */
  async look(id: string, look: Look, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.phoneChange.updateMany({
      where: { id, lookedAt: null },
      data: look,
    });
    return count > 0;
  }
}
