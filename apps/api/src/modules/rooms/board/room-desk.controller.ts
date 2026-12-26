import { Controller, Put, UseGuards } from "@nestjs/common";
import { roomDeskRequest, uuid, type RoomDeskRequest, type RoomsChanged } from "@ampm/core";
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
import { WeddingDayGuard } from "../../../policy/wedding-day.guard.js";
import { ROOMING } from "../room-keys.js";
import { RoomDesk } from "./room-desk.service.js";

const roomParam = z.object({ projectId: uuid, roomId: uuid });
type RoomParam = z.infer<typeof roomParam>;

/** The hotel's desk (TW-56, D-423), behind the `wedding_day` and the `guests` switches. Who may is a right of §7. */
@Controller("projects-admin/weddings/:projectId/rooms/:roomId/desk")
@UseGuards(WeddingDayGuard, GuestsFeatureGuard)
export class RoomDeskController {
  constructor(private readonly desk: RoomDesk) {}

  @Put()
  @RequirePermission(`${ROOMING}.update`, { projectParam: "projectId" })
  @SelfAudited()
  async move(
    @ZodParams(roomParam) at: RoomParam,
    @ZodBody(roomDeskRequest) body: RoomDeskRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<RoomsChanged> {
    return { rooms: await this.desk.move(principal, access, at, body) };
  }
}
