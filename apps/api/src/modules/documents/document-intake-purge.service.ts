import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";

/** The only owner whose documents a retention purge may reach: a hotel information request's own files. */
const INTAKE_OWNER = "hotel_info_request";

/**
 * Purges the documents a hotel information request still owns, once the Super Admin approves their
 * retention clean-up (Slice 14c, D-201; plan decision 20): each row is deleted (soft, audited `delete`),
 * then its bytes. A document a merge filed on the hotel is owned by the hotel and never reached. Idempotent:
 * a purged document is not matched again, and removing bytes that are not there does nothing, so a retried
 * approval finishes what a failed one began.
 */
@Injectable()
export class DocumentIntakePurgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    private readonly logger: AppLogger,
  ) {}

  /** Purges these documents of hotel information requests; answers how many it purged. */
  async purge(ids: readonly string[], actorId: string): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.prisma.document.findMany({
      where: { id: { in: [...ids] }, ownerType: INTAKE_OWNER, deletedAt: null },
      select: { id: true, ownerId: true, storageKey: true },
    });
    for (const row of rows) {
      await this.prisma.$transaction(async (tx) => {
        await tx.document.update({
          where: { id: row.id },
          data: { deletedAt: new Date(), updatedBy: actorId },
          select: { id: true },
        });
        await this.audit.record(
          {
            action: "delete",
            entityType: "document",
            entityId: row.id,
            before: { ownerType: INTAKE_OWNER, ownerId: row.ownerId },
            after: { purged: true, reason: "retention" },
          },
          tx,
        );
      });
      await this.removeBytes(row.storageKey);
    }
    return rows.length;
  }

  /** Bytes that cannot be removed now are logged without their key; the row no longer names them. */
  private async removeBytes(key: string): Promise<void> {
    try {
      await this.storage.deleteObject(key);
    } catch (error) {
      this.logger.warn("documents.purge_bytes_failed", { error: String(error).slice(0, 200) });
    }
  }
}
