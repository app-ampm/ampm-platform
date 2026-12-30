import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { PHONE_CLASHES_AT_ONCE, PHONE_CLASHES_EACH, type PhoneChangeKind } from "@ampm/core";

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

  /**
   * Writes down one that wasn't taken, for whoever runs the wedding to look at; whether it was. It isn't once as many of
   * the same person's wait there as anybody looks through.
   */
  async addNotTaken(row: Prisma.PhoneChangeCreateManyInput): Promise<boolean> {
    const { projectId, userId, outcome } = row;
    const where = { projectId, userId, outcome, lookedAt: null };
    if ((await this.prisma.phoneChange.count({ where })) >= PHONE_CLASHES_EACH) return false;
    return this.add(row);
  }

  /**
   * What of these kinds wasn't taken of a wedding's and nobody has looked at yet: clashes first, and of each the last
   * AMPM heard of. A phone's own time orders nothing.
   */
  notLookedAt(projectId: string, kinds: readonly PhoneChangeKind[]): Promise<StoredRow[]> {
    return this.prisma.phoneChange.findMany({
      where: { projectId, kind: { in: [...kinds] }, outcome: { not: "applied" }, lookedAt: null },
      orderBy: [{ outcome: "asc" }, { createdAt: "desc" }, { id: "desc" }],
      take: PHONE_CLASHES_AT_ONCE,
      select: NOT_TAKEN,
    });
  }

  /** Whether one is a wedding's, of these kinds, and wasn't taken. */
  async isOf(projectId: string, id: string, kinds: readonly PhoneChangeKind[]): Promise<boolean> {
    const kind = { in: [...kinds] };
    const where = { id, projectId, kind, outcome: { not: "applied" } } as const;
    return (await this.prisma.phoneChange.count({ where })) > 0;
  }

  /** Lets one go, and with it what was sent, which nobody reads after that (D-448); whether nobody had yet. */
  async look(id: string, look: Look, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.phoneChange.updateMany({
      where: { id, lookedAt: null },
      data: { ...look, request: Prisma.DbNull },
    });
    return count > 0;
  }
}
