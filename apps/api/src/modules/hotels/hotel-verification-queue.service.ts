import { Injectable } from "@nestjs/common";
import {
  DEFAULT_VERIFICATION_DUE_SOON_DAYS,
  errors,
  type VerificationBulkCreateRequest,
  type VerificationBulkCreateResponse,
  type VerificationQueueItem,
  type VerificationQueuePage,
  type VerificationQueueQuery,
} from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { ConfigService } from "../admin/config/config.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  HotelRatesRepository,
  type VerificationRow,
  type VerificationWriteData,
} from "./hotel-rates.repository.js";
import { toVerificationView } from "./hotel-rates.view.js";
import {
  HotelVerificationQueueRepository,
  type VerificationQueueRow,
} from "./hotel-verification-queue.repository.js";
import { isFutureDated, verificationNextDueAt } from "./rate-card-verification.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function toQueueItem(row: VerificationQueueRow): VerificationQueueItem {
  return {
    ...row,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    nextDueAt: row.nextDueAt ? row.nextDueAt.toISOString() : null,
  };
}

/**
 * What needs re-checking across hotels, and recording several checks of one hotel at once (TW-24;
 * D-235). The bulk record is the single record (`HotelRatesService.recordVerification`) for each group in
 * one transaction: the hotel locked, each row's next due date from the policy, last_verified_at
 * recomputed once, and one audit row per verification, so it lands whole or not at all.
 */
@Injectable()
export class HotelVerificationQueueService {
  constructor(
    private readonly queue: HotelVerificationQueueRepository,
    private readonly rates: HotelRatesRepository,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async list(query: VerificationQueueQuery, now = new Date()): Promise<VerificationQueuePage> {
    const policy = await this.config.get("hotel.verification_policy");
    const dueSoonDays = policy.dueSoonDays ?? DEFAULT_VERIFICATION_DUE_SOON_DAYS;
    const { rows, nextCursor } = await this.queue.list({
      destinationId: query.destinationId,
      fieldGroup: query.fieldGroup,
      dueBy: query.all ? null : new Date(now.getTime() + dueSoonDays * DAY_MS),
      cursor: query.cursor,
      limit: query.limit,
    });
    return { items: rows.map(toQueueItem), nextCursor, dueSoonDays };
  }

  async recordMany(
    hotelId: string,
    request: VerificationBulkCreateRequest,
    actorId: string,
  ): Promise<VerificationBulkCreateResponse> {
    const verifiedAt = request.verifiedAt ? new Date(request.verifiedAt) : new Date();
    if (isFutureDated(verifiedAt, new Date())) {
      throw errors.validation([
        { path: "verifiedAt", message: "A verification cannot be dated in the future" },
      ]);
    }
    const { maxAgeDays } = await this.config.get("hotel.verification_policy");
    const common = {
      source: request.source,
      verifiedAt,
      nextDueAt: verificationNextDueAt(verifiedAt, maxAgeDays),
      notes: request.notes ?? null,
    };
    const rows = await this.rates.transaction(async (tx) => {
      if (!(await this.rates.lockHotel(hotelId, tx))) throw errors.notFound("No such hotel");
      const created = [];
      for (const fieldGroup of request.fieldGroups) {
        created.push(await this.createAudited(hotelId, { ...common, fieldGroup }, actorId, tx));
      }
      await this.rates.recomputeLastVerifiedAt(hotelId, tx);
      return created;
    });
    return { items: rows.map(toVerificationView) };
  }

  /** One group's verification and its audit row, inside the bulk record's transaction. */
  private async createAudited(
    hotelId: string,
    data: VerificationWriteData,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<VerificationRow> {
    const row = await this.rates.createVerification(hotelId, data, actorId, tx);
    await this.audit.record(
      {
        action: "create",
        entityType: "hotel_verification",
        entityId: row.id,
        before: null,
        after: { hotelId, fieldGroup: data.fieldGroup, source: data.source, bulk: true },
        maskImages: false,
      },
      tx,
    );
    return row;
  }
}
