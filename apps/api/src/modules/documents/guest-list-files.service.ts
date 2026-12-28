import { Inject, Injectable } from "@nestjs/common";
import { documentTypeLabel } from "@ampm/core";

import { erased } from "../../common/erased.js";
import type { Agreed } from "../../common/kept-for-a-time.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";

/** Whose guests a file lists. */
interface OfWedding {
  readonly projectId: string;
}

/**
 * Erases the guest lists a family or the team sent as a file, once a Super Admin agreed that the wedding's guests go
 * (D-395): every copy, those that were removed too, whose bytes were kept until somebody said yes (Q8, Q17). As with a
 * sealed file, a store that does not give one up leaves all of it as it was.
 */
@Injectable()
export class GuestListFiles {
  constructor(
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
  ) {}

  async erase(
    { projectId }: OfWedding,
    { by, at }: Agreed,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const rows = await tx.document.findMany({
      where: { projectId, ownerType: "wedding_file", documentType: "guest_list" },
      select: { id: true, storageKey: true, deletedAt: true },
    });
    for (const { id, deletedAt } of rows) {
      const data = { title: documentTypeLabel("guest_list"), deletedAt: deletedAt ?? at };
      await tx.document.update({ where: { id }, data: { ...data, updatedBy: by } });
      const of = { action: "delete", entityType: "document", entityId: id, projectId } as const;
      await this.audit.record({ ...of, after: { ...erased(at), reason: "retention" } }, tx);
    }
    await Promise.all(rows.map(({ storageKey }) => this.storage.deleteObject(storageKey)));
  }
}
