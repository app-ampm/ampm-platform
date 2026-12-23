import { Injectable } from "@nestjs/common";
import type { VendorCategoryUpdateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CATEGORY_SELECT = {
  id: true,
  categoryKey: true,
  name: true,
  sortOrder: true,
  isActive: true,
} as const satisfies Prisma.VendorCategorySelect;

export type VendorCategoryRow = Prisma.VendorCategoryGetPayload<{ select: typeof CATEGORY_SELECT }>;

/** What vendors do (`vendor_categories`), retired ones included. Never deleted: vendors point at them. */
@Injectable()
export class VendorCategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** In the order they were given; two with the same place go by name. */
  list(): Promise<VendorCategoryRow[]> {
    return this.prisma.vendorCategory.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: CATEGORY_SELECT,
    });
  }

  /** Those of these categories a vendor may be given: the ones there are, and not retired. */
  async inUse(ids: readonly string[], tx: Prisma.TransactionClient): Promise<Set<string>> {
    const rows = await tx.vendorCategory.findMany({
      where: { id: { in: [...ids] }, isActive: true, deletedAt: null },
      select: { id: true },
    });
    return new Set(rows.map(({ id }) => id));
  }

  find(id: string, tx: Prisma.TransactionClient): Promise<VendorCategoryRow | null> {
    return tx.vendorCategory.findFirst({
      where: { id, deletedAt: null },
      select: CATEGORY_SELECT,
    });
  }

  /** Whether a category already holds the key, live or not: the key is unique across every row. */
  async keyTaken(categoryKey: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await tx.vendorCategory.count({ where: { categoryKey } })) > 0;
  }

  /** The place after the last category there is. */
  async nextPlace(tx: Prisma.TransactionClient): Promise<number> {
    const { _max } = await tx.vendorCategory.aggregate({ _max: { sortOrder: true } });
    return (_max.sortOrder ?? 0) + 1;
  }

  create(
    category: Pick<VendorCategoryRow, "categoryKey" | "name" | "sortOrder">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VendorCategoryRow> {
    return tx.vendorCategory.create({
      data: { ...category, createdBy: actorId },
      select: CATEGORY_SELECT,
    });
  }

  update(
    id: string,
    change: VendorCategoryUpdateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VendorCategoryRow> {
    return tx.vendorCategory.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: CATEGORY_SELECT,
    });
  }
}
