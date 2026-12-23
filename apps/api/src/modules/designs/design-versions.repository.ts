import { Injectable } from "@nestjs/common";
import type { DesignVersionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

/** Where a version goes, and what that writes beside it. */
export interface VersionMove {
  readonly status: DesignVersionStatus;
  readonly sharedAt?: Date;
  readonly sharedBy?: string;
  readonly approvalId?: string;
  readonly decidedAt?: Date;
  readonly decidedBy?: string;
}

type Tx = Prisma.TransactionClient;

/** Writes to `design_versions`; they are read with their design (`DesignsRepository`). */
@Injectable()
export class DesignVersionsRepository {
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
    { id, status }: { readonly id: string; readonly status: DesignVersionStatus },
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
