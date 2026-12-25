import { Controller, Get, HttpCode, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  roomBlockCreateRequest,
  roomBlockUpdateRequest,
  roomRateRequest,
  uuid,
  type RoomBlockCreateRequest,
  type RoomBlockUpdateRequest,
  type RoomRateRequest,
  type RoomRates,
  type WeddingRoomBlocks,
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
import { GuestsFeatureGuard } from "../../policy/guests-feature.guard.js";
import type { Principal } from "../../policy/principal.types.js";
import { RoomBlocks, type RoomBlockAt } from "./room-blocks.service.js";
import { ROOM_BLOCKS, ROOM_RATES } from "./room-keys.js";
import { RoomRatesService } from "./room-rates.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const blockParam = z.object({ projectId: uuid, blockId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * The rooms a wedding's hotels hold for it (permission-matrix §5.11, D-382), behind the `guests` switch, like the
 * guests who sleep in them. What AMPM pays for one has routes and permissions of its own.
 */
@Controller("projects-admin/weddings/:projectId/room-blocks")
@UseGuards(GuestsFeatureGuard)
export class RoomBlocksController {
  constructor(
    private readonly blocks: RoomBlocks,
    private readonly rates: RoomRatesService,
  ) {}

  @Get()
  @RequirePermission(`${ROOM_BLOCKS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoomBlocks> {
    return this.blocks.list(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ROOM_BLOCKS}.create`, HERE)
  @SelfAudited()
  create(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(roomBlockCreateRequest) body: RoomBlockCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoomBlocks> {
    return this.blocks.create(principal, access, projectId, body);
  }

  @Get("our-rates")
  @RequirePermission(`${ROOM_RATES}.read`, HERE)
  ourRates(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomRates> {
    return this.rates.list(principal, access, projectId);
  }

  @Patch(":blockId")
  @RequirePermission(`${ROOM_BLOCKS}.update`, HERE)
  @SelfAudited()
  update(
    @ZodParams(blockParam) at: RoomBlockAt,
    @ZodBody(roomBlockUpdateRequest) body: RoomBlockUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoomBlocks> {
    return this.blocks.update(principal, access, at, body);
  }

  @Put(":blockId/our-rate")
  @RequirePermission(`${ROOM_RATES}.update`, HERE)
  @SelfAudited()
  setOurRate(
    @ZodParams(blockParam) at: RoomBlockAt,
    @ZodBody(roomRateRequest) body: RoomRateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomRates> {
    return this.rates.set(principal, access, at, body);
  }
}
