import { Controller, Get, Put, UseGuards } from "@nestjs/common";
import {
  checkInRequest,
  uuid,
  type CheckInList,
  type CheckInRequest,
  type FunctionCheckIns,
  type WeddingCheckIns,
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
import { WeddingDayGuard } from "../../../policy/wedding-day.guard.js";
import { CHECK_INS } from "./check-in-keys.js";
import { GuestCheckIns } from "./check-ins.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const doorParam = z.object({ projectId: uuid, functionId: uuid });
type DoorParam = z.infer<typeof doorParam>;

const HERE = { projectParam: "projectId" } as const;

/** Who is in the room at a wedding's functions (TW-50, D-422), behind the `wedding_day` and the `guests` switches. */
@Controller("projects-admin/weddings/:projectId")
@UseGuards(WeddingDayGuard, GuestsFeatureGuard)
export class CheckInsController {
  constructor(private readonly checkIns: GuestCheckIns) {}

  @Get("check-ins")
  @RequirePermission(`${CHECK_INS}.read`, HERE)
  all(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingCheckIns> {
    return this.checkIns.all(principal, access, projectId);
  }

  /** Whom to look for, by household: read once and kept, while who is in is asked for again and again. */
  @Get("check-in-list")
  @RequirePermission(`${CHECK_INS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<CheckInList> {
    return this.checkIns.list(principal, access, projectId);
  }

  @Put("check-ins/:functionId")
  @RequirePermission(`${CHECK_INS}.update`, HERE)
  @SelfAudited()
  mark(
    @ZodParams(doorParam) at: DoorParam,
    @ZodBody(checkInRequest) body: CheckInRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<FunctionCheckIns> {
    return this.checkIns.mark(principal, access, at, body);
  }
}
