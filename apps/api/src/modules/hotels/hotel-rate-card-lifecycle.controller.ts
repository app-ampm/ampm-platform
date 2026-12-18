import { Controller, HttpCode, Post } from "@nestjs/common";
import {
  rateCardDuplicateRequest,
  uuid,
  type RateCardDuplicateRequest,
  type RateCardDuplicateResponse,
  type RateCardView,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import { HotelRateCardLifecycleService } from "./hotel-rate-card-lifecycle.service.js";

const cardParam = z.object({ hotelId: uuid, cardId: uuid });
type CardParam = z.infer<typeof cardParam>;

/**
 * A rate card's season (TW-23, D-236), beside the card routes under `hotels-admin`: retiring is an
 * update of the card, duplicating creates one. Both self-audit.
 */
@Controller("hotels-admin")
export class HotelRateCardLifecycleController {
  constructor(private readonly lifecycle: HotelRateCardLifecycleService) {}

  @Post("hotels/:hotelId/rate-cards/:cardId/retire")
  @RequirePermission("hotels.rate_cards_rate_items.update")
  @HttpCode(200)
  @SelfAudited()
  retire(
    @ZodParams(cardParam) params: CardParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RateCardView> {
    return this.lifecycle.retire(params.hotelId, params.cardId, staffId(principal));
  }

  @Post("hotels/:hotelId/rate-cards/:cardId/duplicate")
  @RequirePermission("hotels.rate_cards_rate_items.create")
  @HttpCode(201)
  @SelfAudited()
  duplicate(
    @ZodParams(cardParam) params: CardParam,
    @ZodBody(rateCardDuplicateRequest) body: RateCardDuplicateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<RateCardDuplicateResponse> {
    return this.lifecycle.duplicate(params.hotelId, params.cardId, body, staffId(principal));
  }
}
