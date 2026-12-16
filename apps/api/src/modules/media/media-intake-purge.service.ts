import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../../storage/storage.types.js";

/**
 * Purges the photos a hotel information request still owns, once the Super Admin approves their retention
 * clean-up (Slice 14c, D-201; plan decision 20): each asset is deleted (soft, audited `delete`), then its
 * original, web and thumbnail renditions. A photo a merge adopted is owned by the hotel and never reached.
 * Idempotent, as the documents' purge is.
 */
@Injectable()
export class MediaIntakePurgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter,
    private readonly logger: AppLogger,
  ) {}

  /** Purges these photos of hotel information requests; answers how many it purged. */
  async purge(ids: readonly string[], actorId: string): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.prisma.mediaAsset.findMany({
      where: { id: { in: [...ids] }, ownerType: "hotel_info_request", deletedAt: null },
      select: { id: true, ownerId: true, storageKey: true, webKey: true, thumbnailKey: true },
    });
    for (const row of rows) {
      await this.prisma.$transaction(async (tx) => {
        await tx.mediaAsset.update({
          where: { id: row.id },
          data: { deletedAt: new Date(), updatedBy: actorId },
          select: { id: true },
        });
        await this.audit.record(
          {
            action: "delete",
            entityType: "media_asset",
            entityId: row.id,
            before: { ownerType: "hotel_info_request", ownerId: row.ownerId },
            after: { purged: true, reason: "retention" },
          },
          tx,
        );
      });
      const keys = [row.storageKey, row.webKey, row.thumbnailKey].flatMap((key) =>
        key ? [key] : [],
      );
      await this.removeBytes(keys);
    }
    return rows.length;
  }

  /** Bytes that cannot be removed now are logged without their keys; the asset no longer names them. */
  private async removeBytes(keys: readonly string[]): Promise<void> {
    try {
      await Promise.all(keys.map((key) => this.storage.deleteObject(key)));
    } catch (error) {
      this.logger.warn("media.purge_bytes_failed", { error: String(error).slice(0, 200) });
    }
  }
}
