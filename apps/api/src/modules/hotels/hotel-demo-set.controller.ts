import { Controller, Get, Put } from "@nestjs/common";
import { hotelDemoSetRequest, type HotelDemoSetRequest, type HotelDemoSetView } from "@ampm/core";

import { ZodBody } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import { HotelDemoSetService } from "./hotel-demo-set.service.js";

/**
 * The demo set on the staff hotel list (TW-21 "bulk set demo visibility", Q3, D-207): read it with its
 * limits, or replace it whole. The same keys as reading and editing a hotel's profile, where the demo flag
 * lives; the service writes one audit row per hotel that joins or leaves.
 */
@Controller("hotels-admin")
export class HotelDemoSetController {
  constructor(private readonly demoSet: HotelDemoSetService) {}

  @Get("demo-set")
  @RequirePermission("hotels.hotel_profiles_client_fields.read")
  get(): Promise<HotelDemoSetView> {
    return this.demoSet.get();
  }

  @Put("demo-set")
  @RequirePermission("hotels.hotel_profiles_client_fields.update")
  @SelfAudited()
  replace(
    @ZodBody(hotelDemoSetRequest) body: HotelDemoSetRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelDemoSetView> {
    return this.demoSet.replace(body.hotelIds, staffId(principal));
  }
}
