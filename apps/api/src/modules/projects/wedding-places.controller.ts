import { Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from "@nestjs/common";
import {
  externalVenueCreateRequest,
  externalVenueUpdateRequest,
  uuid,
  weddingHotelAddRequest,
  weddingHotelUpdateRequest,
  type ExternalVenueCreateRequest,
  type ExternalVenueUpdateRequest,
  type WeddingHotelAddRequest,
  type WeddingHotelUpdateRequest,
  type WeddingPlaces,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingHotelsService } from "./wedding-hotels.service.js";
import { WEDDING_PLACES, WeddingPlacesService } from "./wedding-places.service.js";
import { WeddingVenuesService } from "./wedding-venues.service.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";

const projectParam = z.object({ projectId: uuid });
const placeParam = z.object({ projectId: uuid, placeId: uuid });

type ProjectParam = z.infer<typeof projectParam>;
type PlaceParam = z.infer<typeof placeParam>;

const PROJECT = { projectParam: "projectId" } as const;

/**
 * Where a wedding happens (TW-33, D-311), behind the `weddings` switch: its hotels and the venues outside
 * them, one row of permission-matrix §5.5. That row gives nobody a delete, so whoever may put a place on a
 * wedding may take it off again. Choosing its hotels is theirs too (the field matrix: PM, HT, SA), while the
 * update grant, which a Hospitality Lead holds, changes a venue's details. Every write answers with the
 * places as they then stand, and audits itself in its service's transaction.
 */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingsFeatureGuard)
export class WeddingPlacesController {
  constructor(
    private readonly places: WeddingPlacesService,
    private readonly hotels: WeddingHotelsService,
    private readonly venues: WeddingVenuesService,
  ) {}

  @Get("places")
  @RequirePermission(`${WEDDING_PLACES}.read`, PROJECT)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.places.list(principal, access, projectId);
  }

  @Post("hotels")
  @HttpCode(201)
  @RequirePermission(`${WEDDING_PLACES}.create`, PROJECT)
  @SelfAudited()
  addHotel(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(weddingHotelAddRequest) body: WeddingHotelAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.hotels.add(principal, access, projectId, body);
  }

  @Patch("hotels/:placeId")
  @RequirePermission(`${WEDDING_PLACES}.create`, PROJECT)
  @SelfAudited()
  updateHotel(
    @ZodParams(placeParam) { projectId, placeId }: PlaceParam,
    @ZodBody(weddingHotelUpdateRequest) body: WeddingHotelUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.hotels.update(principal, access, projectId, placeId, body);
  }

  @Delete("hotels/:placeId")
  @RequirePermission(`${WEDDING_PLACES}.create`, PROJECT)
  @SelfAudited()
  removeHotel(
    @ZodParams(placeParam) { projectId, placeId }: PlaceParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.hotels.remove(principal, access, projectId, placeId);
  }

  @Post("venues")
  @HttpCode(201)
  @RequirePermission(`${WEDDING_PLACES}.create`, PROJECT)
  @SelfAudited()
  addVenue(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(externalVenueCreateRequest) body: ExternalVenueCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.venues.add(principal, access, projectId, body);
  }

  @Patch("venues/:placeId")
  @RequirePermission(`${WEDDING_PLACES}.update`, PROJECT)
  @SelfAudited()
  updateVenue(
    @ZodParams(placeParam) { projectId, placeId }: PlaceParam,
    @ZodBody(externalVenueUpdateRequest) body: ExternalVenueUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.venues.update(principal, access, projectId, placeId, body);
  }

  @Delete("venues/:placeId")
  @RequirePermission(`${WEDDING_PLACES}.create`, PROJECT)
  @SelfAudited()
  removeVenue(
    @ZodParams(placeParam) { projectId, placeId }: PlaceParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingPlaces> {
    return this.venues.remove(principal, access, projectId, placeId);
  }
}
