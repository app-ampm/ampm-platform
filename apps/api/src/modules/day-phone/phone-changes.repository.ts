import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const DECIDED = { id: true, userId: true, outcome: true, message: true } as const;
export type DecidedChange = Prisma.PhoneChangeGetPayload<{ select: typeof DECIDED }>;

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
}
