import { Controller, Get, Header, HttpCode, Patch, Post } from "@nestjs/common";
import {
  hotelIntakeContributorCorrection,
  hotelIntakeContributorMask,
  hotelIntakeContributorQuery,
  uuid,
  type HotelIntakeContributor,
  type HotelIntakeContributorCorrection,
  type HotelIntakeContributorExport,
  type HotelIntakeContributorMask,
  type HotelIntakeContributorMasked,
  type HotelIntakeContributorPage,
  type HotelIntakeContributorQuery,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { HOTEL_INTAKE_CONTRIBUTORS } from "../../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { HotelIntakeContributorsService } from "./hotel-intake-contributors.service.js";

const contributorParam = z.object({ id: uuid }).strict();
type ContributorParam = z.infer<typeof contributorParam>;

/**
 * The Super Admin's contributor-privacy tool (Slice 14c, D-201; plan §7.2): find, export, correct and
 * mask the people who filled in hotel information forms. Every answer holds personal details, so none is
 * cached; each change and export is audited in the service.
 */
@Controller("admin/hotel-intake")
export class HotelIntakeContributorsController {
  constructor(private readonly contributors: HotelIntakeContributorsService) {}

  @Get("contributors")
  @RequirePermission("admin.hotel_form_contributors.read")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @Header("Cache-Control", "no-store")
  search(
    @ZodQuery(hotelIntakeContributorQuery) query: HotelIntakeContributorQuery,
  ): Promise<HotelIntakeContributorPage> {
    return this.contributors.search(query);
  }

  @Get("contributors/:id/export")
  @RequirePermission("admin.hotel_form_contributors.export")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  export(
    @ZodParams(contributorParam) params: ContributorParam,
  ): Promise<HotelIntakeContributorExport> {
    return this.contributors.export(params.id);
  }

  @Patch("contributors/:id")
  @RequirePermission("admin.hotel_form_contributors.update")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  correct(
    @ZodParams(contributorParam) params: ContributorParam,
    @ZodBody(hotelIntakeContributorCorrection) body: HotelIntakeContributorCorrection,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelIntakeContributor> {
    return this.contributors.correct(params.id, body, principal);
  }

  @Post("contributors/:id/mask")
  @RequirePermission("admin.hotel_form_contributors.update")
  @RateLimit(HOTEL_INTAKE_CONTRIBUTORS)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  mask(
    @ZodParams(contributorParam) params: ContributorParam,
    @ZodBody(hotelIntakeContributorMask) body: HotelIntakeContributorMask,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelIntakeContributorMasked> {
    return this.contributors.mask(params.id, body, principal);
  }
}
