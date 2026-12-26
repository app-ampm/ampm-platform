import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const ITEM_SELECT = {
  id: true,
  startTime: true,
  endTime: true,
  title: true,
  description: true,
  clientVisible: true,
} as const satisfies Prisma.FunctionProgrammeItemSelect;

export type ProgrammeItemRow = Prisma.FunctionProgrammeItemGetPayload<{
  select: typeof ITEM_SELECT;
}>;

/** What a line of a programme is made of, as it is stored. */
export type ProgrammeItemData = Omit<ProgrammeItemRow, "id">;

/** Queries on `function_programme_items`. The caller has shown that it reaches the function. */
@Injectable()
export class FunctionProgrammeRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** A function's lines in the order they were added; the view puts them in the order they happen. */
  list(functionId: string): Promise<ProgrammeItemRow[]> {
    return this.prisma.functionProgrammeItem.findMany({
      where: { functionId, deletedAt: null },
      orderBy: { id: "asc" },
      select: ITEM_SELECT,
    });
  }

  /** Every line of a wedding's programmes, each with its function. */
  ofWedding(projectId: string): Promise<(ProgrammeItemRow & { readonly functionId: string })[]> {
    return this.prisma.functionProgrammeItem.findMany({
      where: { weddingFunction: { projectId, deletedAt: null }, deletedAt: null },
      orderBy: { id: "asc" },
      select: { ...ITEM_SELECT, functionId: true },
    });
  }

  /** The lines the family reads, and no others. */
  shared(functionId: string): Promise<ProgrammeItemRow[]> {
    return this.prisma.functionProgrammeItem.findMany({
      where: { functionId, clientVisible: true, deletedAt: null },
      orderBy: { id: "asc" },
      select: ITEM_SELECT,
    });
  }

  find(
    functionId: string,
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<ProgrammeItemRow | null> {
    return tx.functionProgrammeItem.findFirst({
      where: { id, functionId, deletedAt: null },
      select: ITEM_SELECT,
    });
  }

  async create(
    functionId: string,
    data: ProgrammeItemData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { id } = await tx.functionProgrammeItem.create({
      data: { ...data, functionId, createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: Partial<ProgrammeItemData> & { readonly deletedAt?: Date },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.functionProgrammeItem.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
    });
  }
}
