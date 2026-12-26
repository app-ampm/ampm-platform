import { Controller, Get, Header, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  eraseGuestRequest,
  guestDataQuery,
  uuid,
  type ErasedGuest,
  type EraseGuestRequest,
  type FoundGuests,
  type GuestDataFile,
  type GuestDataQuery,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { GUEST_DATA } from "../../common/rate-limit/route-limits.js";
import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { GuestData } from "./guest-data.service.js";

const guestParam = z.object({ projectId: uuid, guestId: uuid }).strict();
type GuestParam = z.infer<typeof guestParam>;

const KEY = "closure.guest_data_requests";
const PROJECT = { projectParam: "projectId" } as const;

/**
 * What a guest may ask AMPM about their own details (AC-27.2, D-394), behind the `guests` switch and for the Super Admin
 * alone. Every answer holds personal details, so none is kept by a browser.
 */
@Controller("guests-admin/data")
@UseGuards(GuestsFeatureGuard)
export class GuestDataController {
  constructor(private readonly data: GuestData) {}

  @Get("guests")
  @RequirePermission(`${KEY}.read`)
  @RateLimit(GUEST_DATA)
  @Header("Cache-Control", "no-store")
  search(
    @ZodQuery(guestDataQuery) { search }: GuestDataQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FoundGuests> {
    return this.data.search(principal, access, search);
  }

  /** Everything held of one guest, as a file to hand to them. */
  @Post("weddings/:projectId/guests/:guestId/held")
  @RequirePermission(`${KEY}.export`, PROJECT)
  @RateLimit(GUEST_DATA)
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @SelfAudited()
  take(
    @ZodParams(guestParam) ref: GuestParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<GuestDataFile> {
    return this.data.take(principal, access, ref);
  }

  @Post("weddings/:projectId/guests/:guestId/erase")
  @RequirePermission(`${KEY}.delete`, PROJECT)
  @RateLimit(GUEST_DATA)
  @HttpCode(200)
  @SelfAudited()
  erase(
    @ZodParams(guestParam) ref: GuestParam,
    @ZodBody(eraseGuestRequest) body: EraseGuestRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ErasedGuest> {
    return this.data.erase(principal, access, ref, body);
  }
}
