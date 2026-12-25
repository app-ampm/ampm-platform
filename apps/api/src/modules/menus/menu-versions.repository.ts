import { Injectable } from "@nestjs/common";
import type { MenuCourses, VersionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { VersionMove, VersionTable } from "../shown-versions/version.types.js";
import { toDishRows } from "./menu-dishes.js";

type Tx = Prisma.TransactionClient;

/** Writes to `menu_versions` and `menu_items`; both are read with their menu (`MenusRepository`). */
@Injectable()
export class MenuVersionsRepository implements VersionTable {
  readonly recordType = "menu_version";
  readonly picturesAs = null;

  async create(
    data: {
      readonly menuId: string;
      readonly versionNumber: number;
      readonly summary: string | null;
    },
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const { id } = await tx.menuVersion.create({
      data: { ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: { readonly summary?: string | null; readonly deletedAt?: Date },
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.menuVersion.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  /** Writes a draft's dishes in the place of those it had. */
  async setDishes(menuVersionId: string, courses: MenuCourses, tx: Tx): Promise<void> {
    await tx.menuItem.deleteMany({ where: { menuVersionId } });
    await tx.menuItem.createMany({
      data: toDishRows(courses).map((dish) => ({ ...dish, menuVersionId })),
    });
  }

  async move(
    { id, status }: { readonly id: string; readonly status: VersionStatus },
    to: VersionMove,
    actorId: string,
    tx: Tx,
  ): Promise<boolean> {
    const { count } = await tx.menuVersion.updateMany({
      where: { id, status, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count === 1;
  }
}
