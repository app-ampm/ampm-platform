import { Controller, Get, HttpCode, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  homesWithoutRoomQuery,
  householdStayRequest,
  roomPeopleRequest,
  roomsAddRequest,
  roomStatusRequest,
  roomUpdateRequest,
  uuid,
  type HomesWithoutRoomPage,
  type HomesWithoutRoomQuery,
  type HouseholdRooms,
  type HouseholdStayRequest,
  type RoomPeopleRequest,
  type RoomsAddRequest,
  type RoomsChanged,
  type RoomStatusRequest,
  type RoomUpdateRequest,
  type WeddingRooming,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ROOMING } from "../room-keys.js";
import { HouseholdRoomsService, type HomeAt } from "./household-rooms.service.js";
import { RoomPeople } from "./room-people.service.js";
import { RoomingBoard, type RoomAt } from "./rooming.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const roomParam = z.object({ projectId: uuid, roomId: uuid });
const homeParam = z.object({ projectId: uuid, householdId: uuid });

const HERE = { projectParam: "projectId" } as const;

/**
 * Who sleeps where (TW-55, permission-matrix §5.11, D-383), behind the `guests` switch. Everybody in a room is a guest
 * by name, never with a number, an allergy or a need. Confirming a room and taking one off are rights of §7.
 */
@Controller("projects-admin/weddings/:projectId/rooms")
@UseGuards(GuestsFeatureGuard)
export class RoomingController {
  constructor(
    private readonly board: RoomingBoard,
    private readonly people: RoomPeople,
    private readonly homes: HouseholdRoomsService,
  ) {}

  @Get()
  @RequirePermission(`${ROOMING}.read`, HERE)
  read(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRooming> {
    return this.board.read(principal, access, projectId);
  }

  @Post()
  @HttpCode(201)
  @RequirePermission(`${ROOMING}.create`, HERE)
  @SelfAudited()
  async add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(roomsAddRequest) body: RoomsAddRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomsChanged> {
    return { rooms: await this.board.add(principal, access, projectId, body) };
  }

  @Post("status")
  @HttpCode(200)
  @RequirePermission(`${ROOMING}.update`, HERE)
  @SelfAudited()
  async setStatus(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(roomStatusRequest) body: RoomStatusRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomsChanged> {
    return { rooms: await this.board.setStatus(principal, access, projectId, body) };
  }

  @Get("waiting")
  @RequirePermission(`${ROOMING}.read`, HERE)
  waiting(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodQuery(homesWithoutRoomQuery) query: HomesWithoutRoomQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HomesWithoutRoomPage> {
    return this.homes.roomless(principal, access, projectId, query);
  }

  @Get("homes/:householdId")
  @RequirePermission(`${ROOMING}.read`, HERE)
  ofHome(
    @ZodParams(homeParam) at: HomeAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdRooms> {
    return this.homes.read(principal, access, at);
  }

  @Put("homes/:householdId")
  @RequirePermission(`${ROOMING}.update`, HERE)
  @SelfAudited()
  setStay(
    @ZodParams(homeParam) at: HomeAt,
    @ZodBody(householdStayRequest) body: HouseholdStayRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HouseholdRooms> {
    return this.homes.setStay(principal, access, at, body);
  }

  @Patch(":roomId")
  @RequirePermission(`${ROOMING}.update`, HERE)
  @SelfAudited()
  async update(
    @ZodParams(roomParam) at: RoomAt,
    @ZodBody(roomUpdateRequest) body: RoomUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomsChanged> {
    return { rooms: await this.board.update(principal, access, at, body) };
  }

  @Put(":roomId/people")
  @RequirePermission(`${ROOMING}.update`, HERE)
  @SelfAudited()
  async setPeople(
    @ZodParams(roomParam) at: RoomAt,
    @ZodBody(roomPeopleRequest) body: RoomPeopleRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomsChanged> {
    return { rooms: await this.people.set(principal, access, at, body) };
  }
}
