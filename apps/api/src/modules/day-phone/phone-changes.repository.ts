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

  /** Writes down what became of one. Sent twice at once, the first to be written stands. */
  async add(row: Prisma.PhoneChangeCreateManyInput): Promise<void> {
    await this.prisma.phoneChange.createMany({ data: [row], skipDuplicates: true });
  }
}
