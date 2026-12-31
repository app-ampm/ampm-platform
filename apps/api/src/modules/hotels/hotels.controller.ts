import { Controller, Delete, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  hotelCompareQuery,
  hotelListQuery,
  savedHotelListQuery,
  savedHotelNoteUpdateRequest,
  uuid,
  type DestinationBrowseResponse,
  type DestinationDetailView,
  type HotelCompareQuery,
  type HotelCompareResponse,
  type HotelDetailView,
  type HotelListQuery,
  type HotelPage,
  type SavedHotelIdsResponse,
  type SavedHotelListQuery,
  type SavedHotelNoteUpdateRequest,
  type SavedHotelPage,
  type SavedHotelRemovedResponse,
  type SavedHotelView,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { AuditExempt, CallerChecked, CurrentPrincipal, FAMILY } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelsService } from "./hotels.service.js";

const hotelParam = z.object({ hotelId: uuid });
const destinationParam = z.object({ destinationId: uuid });
type HotelParam = z.infer<typeof hotelParam>;

/**
 * Module C — client hotel discovery (CP-11). Authenticated but NOT @RequirePermission: clients and the
 * demo reach hotels through entitlements, not a staff permission key, so the service gates every call on
 * `principal.entitlements` and scopes reads by `hotelReach`. Not @Public — an anonymous caller has no
 * entitlements. Every denial is a 404 (security.md, denial equals absence).
 */
@Controller("hotels")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "the plan of the caller, and only hotels within its reach; a shortlist is their own account's",
  FAMILY,
)
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Get()
  list(
    @ZodQuery(hotelListQuery) query: HotelListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelPage> {
    return this.hotels.list(principal, query);
  }

  // Declared before `:hotelId` so "saved" resolves to this route, not the hotel-detail param handler.
  @Get("saved")
  listSaved(
    @ZodQuery(savedHotelListQuery) query: SavedHotelListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedHotelPage> {
    return this.hotels.listSaved(principal, query);
  }

  // Declared before `:hotelId` so "saved/ids" resolves here, not to the hotel-detail param handler.
  @Get("saved/ids")
  savedIds(@CurrentPrincipal() principal: Principal): Promise<SavedHotelIdsResponse> {
    return this.hotels.savedIds(principal);
  }

  // Declared before `:hotelId` so "destinations" resolves here, not to the hotel-detail param handler.
  @Get("destinations")
  browseDestinations(@CurrentPrincipal() principal: Principal): Promise<DestinationBrowseResponse> {
    return this.hotels.browseDestinations(principal);
  }

  // CP-03's About (W5 slice 5b): two segments, so it never meets the `:hotelId` route.
  @Get("destinations/:destinationId")
  destination(
    @ZodParams(destinationParam) params: { destinationId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<DestinationDetailView> {
    return this.hotels.destination(principal, params.destinationId);
  }

  // Declared before `:hotelId` so "compare" resolves here, not to the hotel-detail param handler.
  @Get("compare")
  compare(
    @ZodQuery(hotelCompareQuery) query: HotelCompareQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelCompareResponse> {
    return this.hotels.compare(principal, query);
  }

  @Get(":hotelId")
  get(
    @ZodParams(hotelParam) params: HotelParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelDetailView> {
    return this.hotels.get(principal, params.hotelId);
  }

  // A client save is low-stakes and the AuditInterceptor does not fire for a client principal, so
  // @AuditExempt with a reason satisfies the audit-coverage test (decorators.ts) for this mutation.
  @Post(":hotelId/save")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(
    "a client saves a hotel to their own account shortlist; the saved_hotels row is a convenience list, not a §9 internal-user action",
  )
  save(
    @ZodParams(hotelParam) params: HotelParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedHotelView> {
    return this.hotels.save(principal, params.hotelId);
  }

  @Patch(":hotelId/save")
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(
    "a client edits their own free-text note on their account shortlist; a convenience annotation, not a §9 internal-user action",
  )
  updateNote(
    @ZodParams(hotelParam) params: HotelParam,
    @ZodBody(savedHotelNoteUpdateRequest) body: SavedHotelNoteUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedHotelView> {
    return this.hotels.updateNote(principal, params.hotelId, body);
  }

  @Delete(":hotelId/save")
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(
    "a client removes a hotel from their own account shortlist; a convenience list, not a §9 internal-user action",
  )
  unsave(
    @ZodParams(hotelParam) params: HotelParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<SavedHotelRemovedResponse> {
    return this.hotels.unsave(principal, params.hotelId);
  }
}
