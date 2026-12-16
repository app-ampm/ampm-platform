import { Injectable } from "@nestjs/common";
import { HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS, type HotelInfoRequestEventType } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";

const DAY_MS = 86_400_000;

/** A day's figures for the digest: what happened since the last one, and where requests stand now. */
export interface DigestFigures {
  readonly created: number;
  readonly codes: number;
  readonly submitted: number;
  readonly changesRequested: number;
  readonly merged: number;
  readonly reminders: number;
  readonly corrections: number;
  readonly withdrawals: number;
  readonly waiting: number;
  readonly inReview: number;
  readonly expiringSoon: number;
}

type Figure = keyof DigestFigures;

/** The events the digest counts, and the figure each feeds (two feed `withdrawals`). */
const FIGURE_OF: ReadonlyMap<HotelInfoRequestEventType, Figure> = new Map<
  HotelInfoRequestEventType,
  Figure
>([
  ["created", "created"],
  ["code_requested", "codes"],
  ["submitted", "submitted"],
  ["changes_requested", "changesRequested"],
  ["merged", "merged"],
  ["reminder_sent", "reminders"],
  ["correction_requested", "corrections"],
  ["consent_withdrawn", "withdrawals"],
  ["removal_requested", "withdrawals"],
]);
const COUNTED_EVENTS = [...FIGURE_OF.keys()];

type EventFigures = Omit<DigestFigures, "waiting" | "inReview" | "expiringSoon">;

/** The day's events, grouped by type, as the figures each type feeds. */
function countEvents(
  rows: readonly { eventType: HotelInfoRequestEventType; _count: { _all: number } }[],
): EventFigures {
  const counted: Record<Figure, number> = {
    created: 0,
    codes: 0,
    submitted: 0,
    changesRequested: 0,
    merged: 0,
    reminders: 0,
    corrections: 0,
    withdrawals: 0,
    waiting: 0,
    inReview: 0,
    expiringSoon: 0,
  };
  for (const row of rows) {
    const figure = FIGURE_OF.get(row.eventType);
    if (figure) counted[figure] += row._count._all;
  }
  return counted;
}

/**
 * The digest's reads (Slice 14, D-201; plan §4.10): request events in the day before `now`, and the
 * requests waiting for review, in review and three days from expiry at `now`. Test requests are left out,
 * as they are from every measure (plan §4.9).
 */
@Injectable()
export class HotelFormDigestRepository {
  constructor(private readonly prisma: PrismaService) {}

  async figures(now: Date): Promise<DigestFigures> {
    const since = new Date(now.getTime() - DAY_MS);
    const soon = new Date(now.getTime() + HOTEL_INFO_REQUEST_EXPIRING_SOON_DAYS * DAY_MS);
    const real = { isTest: false, deletedAt: null };
    const [events, waiting, inReview, expiringSoon] = await Promise.all([
      this.prisma.hotelInfoRequestEvent.groupBy({
        by: ["eventType"],
        where: {
          eventType: { in: COUNTED_EVENTS },
          occurredAt: { gt: since, lte: now },
          deletedAt: null,
          request: real,
        },
        _count: { _all: true },
      }),
      this.prisma.hotelInfoRequest.count({ where: { ...real, status: "submitted" } }),
      this.prisma.hotelInfoRequest.count({ where: { ...real, status: "in_review" } }),
      this.prisma.hotelInfoRequest.count({
        where: {
          ...real,
          status: { in: ["open", "changes_requested"] },
          expiresAt: { gt: now, lte: soon },
        },
      }),
    ]);
    return { ...countEvents(events), waiting, inReview, expiringSoon };
  }
}
