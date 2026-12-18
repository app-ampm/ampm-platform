import { Injectable } from "@nestjs/common";
import {
  errors,
  type RateCardDuplicateRequest,
  type RateCardDuplicateResponse,
  type RateCardView,
} from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { HotelRateCardLifecycleRepository } from "./hotel-rate-card-lifecycle.repository.js";
import { HotelRatesRepository } from "./hotel-rates.repository.js";
import { toRateCardView } from "./hotel-rates.view.js";

/**
 * Retire a rate card at the end of its season, or duplicate it for the next (TW-23, D-236). A retired card
 * leaves the client's hotel page (only verified and stale cards show there) and is read-only from then
 * on; a duplicate is a new draft that needs verifying before a client sees it. Both are audited.
 */
@Injectable()
export class HotelRateCardLifecycleService {
  constructor(
    private readonly lifecycle: HotelRateCardLifecycleRepository,
    private readonly rates: HotelRatesRepository,
    private readonly audit: AuditService,
  ) {}

  async retire(hotelId: string, cardId: string, actorId: string): Promise<RateCardView> {
    const card = await this.requireCard(hotelId, cardId);
    const retired = card.status !== "retired" && (await this.lifecycle.retire(cardId, actorId));
    if (!retired) throw errors.conflict("This rate card is already retired");
    await this.audit.record({
      action: "update",
      entityType: "hotel_rate_card",
      entityId: cardId,
      before: { status: card.status },
      after: { status: "retired" },
      maskImages: false,
    });
    return this.view(cardId);
  }

  async duplicate(
    hotelId: string,
    cardId: string,
    request: RateCardDuplicateRequest,
    actorId: string,
  ): Promise<RateCardDuplicateResponse> {
    await this.requireCard(hotelId, cardId);
    const copy = await this.lifecycle.duplicate(cardId, request, actorId);
    await this.audit.record({
      action: "create",
      entityType: "hotel_rate_card",
      entityId: copy.id,
      before: null,
      after: { hotelId, duplicatedFrom: cardId, items: copy.copied, skippedItems: copy.skipped },
      maskImages: false,
    });
    return { card: await this.view(copy.id), skippedItems: copy.skipped };
  }

  private async requireCard(hotelId: string, cardId: string): Promise<{ status: string }> {
    const card = await this.rates.findCardInHotel(hotelId, cardId);
    if (!card) throw errors.notFound("No such rate card");
    return card;
  }

  private async view(cardId: string): Promise<RateCardView> {
    const row = await this.rates.findCard(cardId);
    if (!row) throw errors.notFound("No such rate card");
    return toRateCardView(row);
  }
}
