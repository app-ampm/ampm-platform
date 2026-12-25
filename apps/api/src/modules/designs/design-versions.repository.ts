import { Injectable } from "@nestjs/common";
import type { VersionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { VersionMove, VersionTable } from "../shown-versions/version.types.js";

type Tx = Prisma.TransactionClient;

/** Writes to `design_versions`; they are read with their design (`DesignsRepository`). */
@Injectable()
export class DesignVersionsRepository implements VersionTable {
  readonly recordType = "design_version";
  readonly picturesAs = "design_version";

  async create(
    data: {
      readonly designItemId: string;
      readonly versionNumber: number;
      readonly summary: string | null;
    },
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const { id } = await tx.designVersion.create({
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
    await tx.designVersion.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  /** Moves a version on from where the caller found it. False when it has moved since. */
  async move(
    { id, status }: { readonly id: string; readonly status: VersionStatus },
    to: VersionMove,
    actorId: string,
    tx: Tx,
  ): Promise<boolean> {
    const { count } = await tx.designVersion.updateMany({
      where: { id, status, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count === 1;
  }
}
