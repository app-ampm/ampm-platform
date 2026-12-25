import { Injectable } from "@nestjs/common";
import type { VersionStatus } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import type { VersionMove, VersionTable } from "../shown-versions/version.types.js";
import type { StoredWords } from "./invitation-words.js";

type Tx = Prisma.TransactionClient;

/** What a version says, as it is stored. */
interface VersionData extends StoredWords {
  readonly summary: string | null;
}

/** Writes to `invitation_versions`; they are read with their invitation (`InvitationsRepository`). */
@Injectable()
export class InvitationVersionsRepository implements VersionTable {
  readonly recordType = "invitation_version";
  readonly picturesAs = "invitation_version";

  async create(
    data: VersionData & { readonly invitationId: string; readonly versionNumber: number },
    actorId: string,
    tx: Tx,
  ): Promise<string> {
    const { id } = await tx.invitationVersion.create({
      data: { ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: Partial<VersionData> & { readonly deletedAt?: Date },
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.invitationVersion.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }

  async move(
    { id, status }: { readonly id: string; readonly status: VersionStatus },
    to: VersionMove,
    actorId: string,
    tx: Tx,
  ): Promise<boolean> {
    const { count } = await tx.invitationVersion.updateMany({
      where: { id, status, deletedAt: null },
      data: { ...to, updatedBy: actorId },
    });
    return count === 1;
  }
}
