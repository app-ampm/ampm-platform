import { Controller, Get, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  shiftCreateRequest,
  shiftMoveRequest,
  shiftUpdateRequest,
  uuid,
  type DocumentLinkView,
  type ShiftCreateRequest,
  type ShiftMoveRequest,
  type ShiftUpdateRequest,
  type WeddingRoster,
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
import { SHIFTS } from "./roster-keys.js";
import { RosterFiles } from "./roster-files.service.js";
import { Roster } from "./roster.service.js";
import { ShiftMoves } from "./shift-moves.service.js";
import { Shifts, type ShiftAt } from "./shifts.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const shiftParam = z.object({ projectId: uuid, shiftId: uuid });

const HERE = { projectParam: "projectId" } as const;

/** Who of AMPM's is where at a wedding (TW-72, D-409), behind the `wedding_day` switch. Never a family's. */
@Controller("projects-admin/weddings/:projectId/roster")
@UseGuards(WeddingDayGuard)
export class RosterController {
  constructor(
    private readonly roster: Roster,
    private readonly shifts: Shifts,
    private readonly moves: ShiftMoves,
    private readonly files: RosterFiles,
  ) {}

  // Opens to whoever reads only their own shifts too, and the service gives them those.
  @Get()
  @RequirePermission(`${SHIFTS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WeddingRoster> {
    return this.roster.list(principal, projectId);
  }

  @Post("shifts")
  @RequirePermission(`${SHIFTS}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(shiftCreateRequest) body: ShiftCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoster> {
    return this.shifts.add(principal, access, projectId, body);
  }

  @Patch("shifts/:shiftId")
  @RequirePermission(`${SHIFTS}.update`, HERE)
  @SelfAudited()
  change(
    @ZodParams(shiftParam) at: ShiftAt,
    @ZodBody(shiftUpdateRequest) body: ShiftUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoster> {
    return this.shifts.change(principal, access, at, body);
  }

  // Whoever is on a shift may only read it, so reading opens this and the service asks whose it is (§7).
  @Put("shifts/:shiftId/status")
  @RequirePermission(`${SHIFTS}.read`, HERE)
  @SelfAudited()
  move(
    @ZodParams(shiftParam) at: ShiftAt,
    @ZodBody(shiftMoveRequest) body: ShiftMoveRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<WeddingRoster> {
    return this.moves.move(principal, at, body);
  }

  /** The roster made into a PDF as it stands, and a 15-minute link to it. */
  @Post("link")
  @RequirePermission(`${SHIFTS}.update`, HERE)
  @SelfAudited()
  link(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, projectId);
  }

  /** Send everyone their times: those for whom something is new. */
  @Post("sendings")
  @RequirePermission(`${SHIFTS}.update`, HERE)
  @SelfAudited()
  send(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRoster> {
    return this.shifts.send(principal, access, projectId);
  }
}
