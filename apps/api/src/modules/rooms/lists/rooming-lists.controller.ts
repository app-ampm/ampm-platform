import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  giveRoomingListRequest,
  takeRoomingListRequest,
  uuid,
  type GiveRoomingListRequest,
  type RoomingListFile,
  type TakeRoomingListRequest,
  type WeddingRoomingLists,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ROOMING_LIST } from "../room-keys.js";
import { RoomingLists } from "./rooming-lists.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const listParam = z.object({ projectId: uuid, listId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * The rooming lists of a wedding's hotels (§5.16 "Rooming list", AC-30.4, D-385), behind the `guests` switch. Taking one
 * out of AMPM is the hospitality team's and the Super Admin's, and so is writing down that the hotel has it.
 */
@Controller("projects-admin/weddings/:projectId/rooming-lists")
@UseGuards(GuestsFeatureGuard)
export class RoomingListsController {
  constructor(private readonly lists: RoomingLists) {}

  @Get()
  @RequirePermission(`${ROOMING_LIST}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoomingLists> {
    return this.lists.read(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ROOMING_LIST}.export`, HERE)
  @SelfAudited()
  take(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(takeRoomingListRequest) { hotelId }: TakeRoomingListRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomingListFile> {
    return this.lists.take(principal, access, projectId, hotelId);
  }

  @Post(":listId/given")
  @HttpCode(200)
  @RequirePermission(`${ROOMING_LIST}.export`, HERE)
  @SelfAudited()
  give(
    @ZodParams(listParam) at: z.infer<typeof listParam>,
    @ZodBody(giveRoomingListRequest) body: GiveRoomingListRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoomingLists> {
    return this.lists.give(principal, access, at, body);
  }
}
