import { Inject, Injectable } from "@nestjs/common";
import { errors, IDENTITY_ERRORS } from "@ampm/core";

import { erased } from "../../common/erased.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { RESTRICTED_STORE, type StorageAdapter } from "../../storage/storage.types.js";

/** Whose deletion was agreed to, by whom and when. */
export interface SealedFileErasure {
  readonly ids: readonly string[];
  readonly by: string;
  readonly at: Date;
}

/**
 * Erases files of the restricted store for good, once somebody said yes to it (Q8, Q17, D-394): a guest's identity
 * documents and no other. Each row is deleted (soft, audited `delete`) and then its bytes, inside the caller's
 * transaction: when the store does not give a file up, nothing of it is written, and AMPM does not say that it is gone.
 * Removing bytes that are not there does nothing, so what a cut-off erasure began is finished by the next.
 */
@Injectable()
export class SealedFiles {
  constructor(
    private readonly audit: AuditService,
    @Inject(RESTRICTED_STORE) private readonly store: StorageAdapter | null,
  ) {}

  async erase({ ids, by, at }: SealedFileErasure, tx: Prisma.TransactionClient): Promise<void> {
    if (ids.length === 0) return;
    const { store } = this;
    if (!store) throw errors.unavailable(IDENTITY_ERRORS.noStore);
    const rows = await tx.document.findMany({
      where: { id: { in: [...ids] }, documentType: "identity" },
      select: { id: true, ownerId: true, storageKey: true },
    });
    for (const { id, ownerId } of rows) {
      await tx.document.update({ where: { id }, data: { deletedAt: at, updatedBy: by } });
      const of = { action: "delete", entityType: "document", entityId: id } as const;
      const before = { ownerType: "identity_document", ownerId };
      await this.audit.record({ ...of, before, after: erased(at) }, tx);
    }
    await Promise.all(rows.map(({ storageKey }) => store.deleteObject(storageKey)));
  }
}
