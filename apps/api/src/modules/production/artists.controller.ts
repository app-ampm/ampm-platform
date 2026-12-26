import { Controller, Delete, Get, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  artistCreateRequest,
  artistFeeRequest,
  artistMoveRequest,
  artistUpdateRequest,
  uuid,
  type ArtistCreateRequest,
  type ArtistFeeRequest,
  type ArtistFees,
  type ArtistMoveRequest,
  type ArtistUpdateRequest,
  type WeddingProduction,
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
import { WeddingDayGuard } from "../../policy/wedding-day.guard.js";
import { ArtistFeesService } from "./artist-fees.service.js";
import { Artists, type ArtistAt } from "./artists.service.js";
import { ARTIST_FEES, ARTISTS } from "./production-keys.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const artistParam = z.object({ projectId: uuid, artistId: uuid });

const HERE = { projectParam: "projectId" } as const;

/** The acts of a wedding (TW-64, D-405), and apart from them what each is paid (RESTRICTED-FINANCE). */
@Controller("projects-admin/weddings/:projectId/production/artists")
@UseGuards(WeddingDayGuard)
export class ArtistsController {
  constructor(
    private readonly artists: Artists,
    private readonly fees: ArtistFeesService,
  ) {}

  @Post()
  @RequirePermission(`${ARTISTS}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(artistCreateRequest) body: ArtistCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.artists.add(principal, access, projectId, body);
  }

  @Get("fees")
  @RequirePermission(`${ARTIST_FEES}.read`, HERE)
  listFees(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ArtistFees> {
    return this.fees.list(principal, access, projectId);
  }

  @Patch(":artistId")
  @RequirePermission(`${ARTISTS}.update`, HERE)
  @SelfAudited()
  change(
    @ZodParams(artistParam) at: ArtistAt,
    @ZodBody(artistUpdateRequest) body: ArtistUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.artists.change(principal, access, at, body);
  }

  @Put(":artistId/status")
  @RequirePermission(`${ARTISTS}.update`, HERE)
  @SelfAudited()
  move(
    @ZodParams(artistParam) at: ArtistAt,
    @ZodBody(artistMoveRequest) body: ArtistMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.artists.move(principal, access, at, body);
  }

  @Delete(":artistId")
  @RequirePermission(`${ARTISTS}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(artistParam) at: ArtistAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingProduction> {
    return this.artists.remove(principal, access, at);
  }

  @Put(":artistId/fee")
  @RequirePermission(`${ARTIST_FEES}.update`, HERE)
  @SelfAudited()
  setFee(
    @ZodParams(artistParam) at: ArtistAt,
    @ZodBody(artistFeeRequest) body: ArtistFeeRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<ArtistFees> {
    return this.fees.set(principal, access, at, body);
  }
}
