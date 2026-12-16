import { Injectable } from "@nestjs/common";
import {
  HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS,
  isLiveHotelInfoRequestStatus,
  type HotelInfoRequestStatus,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { chaseWhere } from "./hotel-info-request-chase.js";
import type { SentReminder } from "./hotel-info-request-reminder.rules.js";

const DAY_MS = 86_400_000;

/** A hotel and its requests, newest first, as `refreshTargets` reads them. */
interface HotelWithRequests {
  readonly id: string;
  readonly name: string;
  readonly infoRequests: readonly {
    readonly status: HotelInfoRequestStatus;
    readonly reference: string;
    readonly recipientName: string | null;
    readonly recipientEmail: string | null;
  }[];
}

function refreshTargetOf(hotel: HotelWithRequests): RefreshTarget {
  const live = hotel.infoRequests.find((request) => isLiveHotelInfoRequestStatus(request.status));
  const recipient = hotel.infoRequests.find((request) => request.recipientEmail !== null);
  return {
    id: hotel.id,
    name: hotel.name,
    liveReference: live?.reference ?? null,
    recipientName: recipient?.recipientName ?? null,
    recipientEmail: recipient?.recipientEmail ?? null,
  };
}
/** The most requests one daily run reminds; the rest wait a day (there are far fewer in practice). */
const DUE_BATCH = 500;

/** A hotel a bulk refresh names: its catalogue name, any live request, and its latest recipient. */
export interface RefreshTarget {
  readonly id: string;
  readonly name: string;
  readonly liveReference: string | null;
  readonly recipientName: string | null;
  readonly recipientEmail: string | null;
}

/**
 * The reads behind refresh and reminders (Slice 14, D-201): the hotels a bulk refresh names; a request's
 * sent reminders and whether a code was ever asked, both inside the caller's transaction; and the
 * requests the daily job looks at.
 */
@Injectable()
export class HotelInfoRequestRefreshRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The live hotels among `hotelIds`, each with its live request's reference and the recipient of its
   * latest request that had one (the address AMPM entered then). A hotel that is unknown or deleted is
   * absent. Each create still checks the hotel and its live request under lock.
   */
  async refreshTargets(hotelIds: readonly string[]): Promise<Map<string, RefreshTarget>> {
    const hotels = await this.prisma.hotel.findMany({
      where: { id: { in: [...hotelIds] }, deletedAt: null },
      select: {
        id: true,
        name: true,
        infoRequests: {
          where: { deletedAt: null },
          select: { status: true, reference: true, recipientName: true, recipientEmail: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    return new Map(hotels.map((hotel) => [hotel.id, refreshTargetOf(hotel)]));
  }

  /** The request's reminders, newest first. */
  sent(requestId: string, tx: Prisma.TransactionClient): Promise<SentReminder[]> {
    return tx.hotelInfoRequestEvent.findMany({
      where: { requestId, eventType: "reminder_sent", deletedAt: null },
      select: { occurredAt: true, detail: true },
      orderBy: { occurredAt: "desc" },
    });
  }

  /** Whether anyone holding the link ever asked for a code. */
  async hasCodeRequest(requestId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const where = { requestId, eventType: "code_requested", deletedAt: null } as const;
    return (await tx.hotelInfoRequestEvent.count({ where })) > 0;
  }

  /**
   * The requests the daily job may remind at `now`, soonest expiry first: with a recipient, unexpired,
   * and either no code a week after the link was issued, or the hotel still filling in the form three days
   * from expiry. The job reads each again under its lock before sending anything.
   */
  async dueIds(now: Date): Promise<string[]> {
    const soon = new Date(now.getTime() + HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS * DAY_MS);
    const rows = await this.prisma.hotelInfoRequest.findMany({
      where: {
        deletedAt: null,
        recipientEmail: { not: null },
        expiresAt: { gt: now },
        OR: [
          chaseWhere("no_code", now),
          { status: { in: ["open", "changes_requested"] }, expiresAt: { lte: soon } },
        ],
      },
      select: { id: true },
      orderBy: { expiresAt: "asc" },
      take: DUE_BATCH,
    });
    return rows.map((row) => row.id);
  }
}
