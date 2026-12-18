import { Injectable } from "@nestjs/common";
import type { RateCardDuplicateRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";

/** A live item's own fields, and whether the room or venue it prices is still live. */
const COPY_ITEM_SELECT = {
  itemType: true,
  roomCategoryId: true,
  venueId: true,
  amount: true,
  amountMax: true,
  isIndicative: true,
  unit: true,
  minQuantity: true,
  inclusionsText: true,
  clientVisible: true,
  roomCategory: { select: { deletedAt: true } },
  venue: { select: { deletedAt: true } },
} as const;

/** The source card's fields the copy keeps, and its live items. */
const COPY_CARD_SELECT = {
  hotelId: true,
  currency: true,
  source: true,
  internalNotes: true,
  items: { where: { deletedAt: null }, select: COPY_ITEM_SELECT },
} as const;

/**
 * A rate card's season lifecycle (TW-23, D-236): retire it, or copy it into a new draft. Module C's own
 * tables only; the service confirms the card belongs to the hotel first.
 */
@Injectable()
export class HotelRateCardLifecycleRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Retire a card that is not retired yet; false when another request retired it first. */
  async retire(cardId: string, actorId: string): Promise<boolean> {
    const { count } = await this.prisma.hotelRateCard.updateMany({
      where: { id: cardId, deletedAt: null, status: { not: "retired" } },
      data: { status: "retired", updatedBy: actorId },
    });
    return count === 1;
  }

  /**
   * Copy the card and its live items into a new draft in one transaction. An item whose room category or
   * venue was removed since is left behind: a new season's card must not price a room the hotel no longer
   * has. The copy is unverified, whatever the source was.
   */
  async duplicate(
    cardId: string,
    request: RateCardDuplicateRequest,
    actorId: string,
  ): Promise<{ id: string; copied: number; skipped: number }> {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.hotelRateCard.findFirstOrThrow({
        where: { id: cardId, deletedAt: null },
        select: COPY_CARD_SELECT,
      });
      const kept = source.items.filter(
        (item) => item.roomCategory?.deletedAt == null && item.venue?.deletedAt == null,
      );
      const card = await tx.hotelRateCard.create({
        data: {
          hotelId: source.hotelId,
          name: request.name,
          validFrom: request.validFrom ? new Date(request.validFrom) : null,
          validTo: request.validTo ? new Date(request.validTo) : null,
          currency: source.currency,
          source: source.source,
          internalNotes: source.internalNotes,
          createdBy: actorId,
          updatedBy: actorId,
        },
        select: { id: true },
      });
      await tx.hotelRateItem.createMany({
        data: kept.map(({ roomCategory: _room, venue: _venue, ...item }) => ({
          ...item,
          rateCardId: card.id,
          createdBy: actorId,
          updatedBy: actorId,
        })),
      });
      return { id: card.id, copied: kept.length, skipped: source.items.length - kept.length };
    });
  }
}
