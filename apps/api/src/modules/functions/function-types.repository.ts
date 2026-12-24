import { Injectable } from "@nestjs/common";
import type { FunctionTypeUpdateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const TYPE_SELECT = {
  id: true,
  typeKey: true,
  name: true,
  sortOrder: true,
  isActive: true,
} as const satisfies Prisma.FunctionTypeSelect;

export type FunctionTypeRow = Prisma.FunctionTypeGetPayload<{ select: typeof TYPE_SELECT }>;

/** The order the Super Admin gave them; two with the same place go by name. */
const IN_ORDER = [
  { sortOrder: "asc" },
  { name: "asc" },
] as const satisfies Prisma.FunctionTypeOrderByWithRelationInput[];

/** The kinds of function (`function_types`), retired ones included. Never deleted: functions point at them. */
@Injectable()
export class FunctionTypesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<FunctionTypeRow[]> {
    return this.prisma.functionType.findMany({
      where: { deletedAt: null },
      orderBy: [...IN_ORDER],
      select: TYPE_SELECT,
    });
  }

  /** The kinds a new function may have. */
  inUse(): Promise<FunctionTypeRow[]> {
    return this.prisma.functionType.findMany({
      where: { deletedAt: null, isActive: true },
      orderBy: [...IN_ORDER],
      select: TYPE_SELECT,
    });
  }

  async isInUse(id: string): Promise<boolean> {
    const where = { id, isActive: true, deletedAt: null };
    return (await this.prisma.functionType.count({ where })) > 0;
  }

  find(id: string, tx: Prisma.TransactionClient): Promise<FunctionTypeRow | null> {
    return tx.functionType.findFirst({ where: { id, deletedAt: null }, select: TYPE_SELECT });
  }

  /** Whether a kind already holds the key, live or not: the key is unique across every row. */
  async keyTaken(typeKey: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await tx.functionType.count({ where: { typeKey } })) > 0;
  }

  /** The place after the last kind there is. */
  async nextPlace(tx: Prisma.TransactionClient): Promise<number> {
    const { _max } = await tx.functionType.aggregate({ _max: { sortOrder: true } });
    return (_max.sortOrder ?? 0) + 1;
  }

  create(
    type: Pick<FunctionTypeRow, "typeKey" | "name" | "sortOrder">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<FunctionTypeRow> {
    return tx.functionType.create({
      data: { ...type, createdBy: actorId },
      select: TYPE_SELECT,
    });
  }

  update(
    id: string,
    change: FunctionTypeUpdateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<FunctionTypeRow> {
    return tx.functionType.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: TYPE_SELECT,
    });
  }
}
