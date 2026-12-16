import { Controller, Get, Header, HttpCode, Post } from "@nestjs/common";
import {
  hotelIntakeRetentionApproval,
  type HotelIntakeRetentionApproval,
  type HotelIntakeRetentionCandidates,
  type HotelIntakeRetentionResult,
} from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { HOTEL_INTAKE_CONTRIBUTORS } from "../../../common/rate-limit/route-limits.js";
import { ZodBody } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { HotelIntakeRetentionService } from "./hotel-intake-retention.service.js";

/**
 * The hotel form's retention clean-ups (Slice 14c, D-201; plan decision 20 and §7.2): the candidates as
 * of now, for the Super Admin who reads contributors, and their approval, the Super Admin's alone (§5.15
 * "Approve a retention deletion proposed by the retention job"). Audited in the service; never cached.
 */
@Controller("admin/hotel-intake")
export class HotelIntakeRetentionController {
  constructor(private readonly retention: HotelIntakeRetentionService) {}

  @Get("retention-candidates")
  @RequirePermission("admin.hotel_form_contributors.read")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @Header("Cache-Control", "no-store")
  candidates(): Promise<HotelIntakeRetentionCandidates> {
    return this.retention.candidates();
  }

  @Post("retention-candidates/approve")
  @RequirePermission("closure.approve_retention_deletion_proposed.approve")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  approve(
    @ZodBody(hotelIntakeRetentionApproval) body: HotelIntakeRetentionApproval,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelIntakeRetentionResult> {
    return this.retention.approve(body, principal);
  }
}
