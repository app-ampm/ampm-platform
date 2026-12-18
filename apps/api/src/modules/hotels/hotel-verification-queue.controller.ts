import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  uuid,
  verificationBulkCreateRequest,
  verificationQueueQuery,
  type VerificationBulkCreateRequest,
  type VerificationBulkCreateResponse,
  type VerificationQueuePage,
  type VerificationQueueQuery,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import { HotelVerificationQueueService } from "./hotel-verification-queue.service.js";

const hotelParam = z.object({ hotelId: uuid });
type HotelParam = z.infer<typeof hotelParam>;

/**
 * The verification queue across hotels and the bulk record for one hotel (TW-24; D-235), under the
 * `hotels-admin` prefix with the other staff hotel routes. Reading is `hotels.verifications.read`;
 * recording is `hotels.verifications.create` (HT, SA) and audits each verification itself.
 */
@Controller("hotels-admin")
export class HotelVerificationQueueController {
  constructor(private readonly queue: HotelVerificationQueueService) {}

  @Get("verification-queue")
  @RequirePermission("hotels.verifications.read")
  list(
    @ZodQuery(verificationQueueQuery) query: VerificationQueueQuery,
  ): Promise<VerificationQueuePage> {
    return this.queue.list(query);
  }

  @Post("hotels/:hotelId/verifications/bulk")
  @RequirePermission("hotels.verifications.create")
  @HttpCode(201)
  @SelfAudited()
  recordMany(
    @ZodParams(hotelParam) params: HotelParam,
    @ZodBody(verificationBulkCreateRequest) body: VerificationBulkCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<VerificationBulkCreateResponse> {
    return this.queue.recordMany(params.hotelId, body, staffId(principal));
  }
}
