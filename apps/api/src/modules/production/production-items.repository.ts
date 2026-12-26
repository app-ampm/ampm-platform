import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const ITEM = {
  id: true,
  functionId: true,
  category: true,
  description: true,
  quantity: true,
  status: true,
  ownerUserId: true,
  owner: { select: { name: true } },
  vendorAssignmentId: true,
  assignment: { select: { vendor: { select: { name: true } } } },
  checklistItemId: true,
  check: { select: { deletedAt: true } },
  readyBy: true,
  notes: true,
  version: true,
} as const satisfies Prisma.ProductionItemSelect;

export type ProductionItemRow = Prisma.ProductionItemGetPayload<{ select: typeof ITEM }>;

/** A thing as it is written. */
export type ProductionItemData = Pick<
  Prisma.ProductionItemUncheckedCreateInput,
  | "category"
  | "description"
  | "quantity"
  | "ownerUserId"
  | "vendorAssignmentId"
  | "checklistItemId"
  | "readyBy"
  | "notes"
>;
export type ProductionItemPatch = Partial<ProductionItemData> &
  Pick<Prisma.ProductionItemUncheckedUpdateInput, "status" | "deletedAt">;

const STANDING = { deletedAt: null } as const;

/** Queries on `production_items`. The caller has shown that it reaches the wedding. */
@Injectable()
export class ProductionItemsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's things by kind, then by when they have to be there; those with no time last. */
  list(projectId: string): Promise<ProductionItemRow[]> {
    return this.prisma.productionItem.findMany({
      where: { projectId, ...STANDING },
      orderBy: [{ category: "asc" }, { readyBy: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      select: ITEM,
    });
  }

  find(projectId: string, id: string, tx: Tx): Promise<ProductionItemRow | null> {
    return tx.productionItem.findFirst({ where: { id, projectId, ...STANDING }, select: ITEM });
  }

  /** Everything that stands behind a check. */
  behind(checklistItemId: string, tx: Tx): Promise<Pick<ProductionItemRow, "id" | "status">[]> {
    return tx.productionItem.findMany({
      where: { checklistItemId, ...STANDING },
      select: { id: true, status: true },
    });
  }

  count(functionId: string, tx: Tx): Promise<number> {
    return tx.productionItem.count({ where: { functionId, ...STANDING } });
  }

  async add(
    at: { readonly projectId: string; readonly functionId: string },
    item: ProductionItemData,
    createdBy: string,
    tx: Tx,
  ): Promise<string> {
    const data = { ...at, ...item, createdBy };
    return (await tx.productionItem.create({ data, select: { id: true } })).id;
  }

  /** Changes a thing and counts its version up. The wedding is held, so nothing comes in between. */
  async update(id: string, patch: ProductionItemPatch, updatedBy: string, tx: Tx): Promise<void> {
    const data = { ...patch, updatedBy, version: { increment: 1 } };
    await tx.productionItem.update({ where: { id }, data });
  }

  /** How many things each function still waits for or has standing, after a large change (D-327). */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Tx,
  ): Promise<{ readonly functionId: string; readonly count: number }[]> {
    const rows = await tx.productionItem.groupBy({
      by: ["functionId"],
      where: {
        projectId,
        ...(functionId ? { functionId } : {}),
        ...STANDING,
        status: { not: "struck" },
        weddingFunction: { ...STANDING, status: { not: "cancelled" } },
      },
      _count: true,
    });
    return rows.map((row) => ({ functionId: row.functionId, count: row._count }));
  }
}
