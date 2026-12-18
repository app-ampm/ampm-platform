import { Injectable } from "@nestjs/common";
import type {
  HotelVerificationFieldGroup,
  HotelVerificationRecordedSource,
  HotelVerificationStatus,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

/** One queue row as the query returns it. */
export interface VerificationQueueRow {
  readonly id: string;
  readonly hotelId: string;
  readonly hotelName: string;
  readonly destinationId: string;
  readonly destinationName: string;
  readonly fieldGroup: HotelVerificationFieldGroup;
  readonly status: HotelVerificationStatus;
  readonly verifiedAt: Date | null;
  readonly verifiedBy: string | null;
  readonly verifiedByName: string | null;
  readonly source: HotelVerificationRecordedSource | null;
  readonly nextDueAt: Date | null;
}

export interface VerificationQueueFilters {
  readonly destinationId?: string | undefined;
  readonly fieldGroup?: HotelVerificationFieldGroup | undefined;
  /** Stale or due by this time; null lists every group's newest verification. */
  readonly dueBy: Date | null;
  readonly cursor?: string | undefined;
  readonly limit: number;
}

const ALWAYS = Prisma.sql`TRUE`;

/** The queue's own filters, on the joined row (`l` the newest verification, `h` its hotel). */
function queueFilters(filters: VerificationQueueFilters): Prisma.Sql {
  const destination = filters.destinationId
    ? Prisma.sql`h.destination_id = ${filters.destinationId}::uuid`
    : ALWAYS;
  const group = filters.fieldGroup
    ? Prisma.sql`l.field_group::text = ${filters.fieldGroup}`
    : ALWAYS;
  const window = filters.dueBy
    ? Prisma.sql`(l.status::text = 'stale' OR l.next_due_at <= ${filters.dueBy})`
    : ALWAYS;
  return Prisma.sql`${destination} AND ${group} AND ${window}`;
}

/**
 * Keyset paging on (due date, id): rows after the cursor's verification. The key is read from the
 * verifications table, not the queue, so a cursor whose row was just re-verified (and left the queue)
 * still pages on from where it stood.
 */
function afterCursor(cursor: string | undefined): Prisma.Sql {
  if (!cursor) return ALWAYS;
  return Prisma.sql`(COALESCE(l.next_due_at, '-infinity'::timestamptz), l.id) > (
    SELECT COALESCE(c.next_due_at, '-infinity'::timestamptz), c.id
    FROM hotel_verifications c WHERE c.id = ${cursor}::uuid)`;
}

/**
 * The verification queue (TW-24; D-235). Read-only over Module C's own tables (hotels, destinations,
 * hotel_verifications), with the verifier's name from users, as the lead list reads its owner's.
 */
@Injectable()
export class HotelVerificationQueueRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Each active hotel's newest live verification per field group (by verified date), soonest due first.
   * A group never verified has no row: the catalogue's Never verified filter finds those hotels.
   */
  async list(
    filters: VerificationQueueFilters,
  ): Promise<{ rows: VerificationQueueRow[]; nextCursor: string | null }> {
    const rows = await this.prisma.$queryRaw<VerificationQueueRow[]>`
      WITH latest AS (
        SELECT DISTINCT ON (v.hotel_id, v.field_group)
          v.id, v.hotel_id, v.field_group, v.status, v.verified_at, v.verified_by, v.source, v.next_due_at
        FROM hotel_verifications v
        WHERE v.deleted_at IS NULL AND v.status::text IN ('verified', 'stale')
        ORDER BY v.hotel_id, v.field_group, v.verified_at DESC NULLS LAST, v.id DESC
      )
      SELECT l.id, l.hotel_id AS "hotelId", h.name AS "hotelName", h.destination_id AS "destinationId",
        d.name AS "destinationName", l.field_group::text AS "fieldGroup", l.status::text AS "status",
        l.verified_at AS "verifiedAt", l.verified_by AS "verifiedBy", u.name AS "verifiedByName", l.source::text AS "source",
        l.next_due_at AS "nextDueAt"
      FROM latest l
      JOIN hotels h ON h.id = l.hotel_id AND h.deleted_at IS NULL AND h.status::text = 'active'
      JOIN destinations d ON d.id = h.destination_id
      LEFT JOIN users u ON u.id = l.verified_by
      WHERE ${queueFilters(filters)} AND ${afterCursor(filters.cursor)}
      ORDER BY COALESCE(l.next_due_at, '-infinity'::timestamptz), l.id
      LIMIT ${filters.limit + 1}`;
    const hasMore = rows.length > filters.limit;
    const page = hasMore ? rows.slice(0, filters.limit) : rows;
    return { rows: page, nextCursor: hasMore ? page[page.length - 1]!.id : null };
  }
}
