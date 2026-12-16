import { Controller, Header, HttpCode, Post } from "@nestjs/common";
import {
  hotelInfoRequestBulkRefreshRequest,
  uuid,
  type HotelInfoRequestBulkRefreshRequest,
  type HotelInfoRequestBulkRefreshResult,
  type HotelInfoRequestReminded,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { HOTEL_FORM_BULK, HOTEL_FORM_REMINDERS } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelInfoRequestBulkService } from "./hotel-info-request-bulk.service.js";
import { HotelInfoRequestReminderService } from "./hotel-info-request-reminder.service.js";

const requestParam = z.object({ id: uuid }).strict();
type RequestParam = z.infer<typeof requestParam>;

/**
 * Refresh and reminders, the staff side (Slice 14, D-201; plan §7.2): bulk refresh requests (the Hotels
 * list's "Request updates", `hotels.info_requests.create`), answered with each link once and so never
 * cached; and a reminder by hand (TW-99 Remind, `.update`). Both are audited in their services, each
 * request created with the action `share`, and each reminder too.
 */
@Controller("hotels-admin")
export class HotelInfoRequestRefreshController {
  constructor(
    private readonly bulk: HotelInfoRequestBulkService,
    private readonly reminders: HotelInfoRequestReminderService,
  ) {}

  @Post("info-requests/bulk")
  @RequirePermission("hotels.info_requests.create")
  @RateLimit(HOTEL_FORM_BULK)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  bulkRefresh(
    @ZodBody(hotelInfoRequestBulkRefreshRequest) body: HotelInfoRequestBulkRefreshRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestBulkRefreshResult> {
    return this.bulk.create(body, principal);
  }

  @Post("info-requests/:id/remind")
  @RequirePermission("hotels.info_requests.update")
  @RateLimit(HOTEL_FORM_REMINDERS)
  @HttpCode(200)
  @SelfAudited()
  remind(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestReminded> {
    return this.reminders.remind(params.id, principal);
  }
}
