import { Controller, Delete, Get, HttpCode, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  cueCreateRequest,
  cueMoveRequest,
  cueShiftRequest,
  cueUpdateRequest,
  uuid,
  type CueCreateRequest,
  type CueMoveRequest,
  type CueShiftRequest,
  type CueUpdateRequest,
  type DocumentLinkView,
  type WeddingRunOfShow,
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
import { CueMoves } from "./cue-moves.service.js";
import type { SheetAt } from "./cues.repository.js";
import { Cues, type CueAt } from "./cues.service.js";
import { CUES, VENDOR_CUES } from "./run-of-show-keys.js";
import { RunOfShowFiles } from "./run-of-show-files.service.js";
import { RunOfShow } from "./run-of-show.service.js";
import { Sheets } from "./sheets.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const cueParam = z.object({ projectId: uuid, cueId: uuid });
const functionParam = z.object({ projectId: uuid, functionId: uuid });

const HERE = { projectParam: "projectId" } as const;
/** Opens to a Vendor Coordinator too, whom the service holds to the cues of vendors. */
const VENDORS_TOO = { ...HERE, fields: VENDOR_CUES } as const;

/** The run of show of a wedding's functions (TW-73, D-407), behind the `wedding_day` switch. Never a family's. */
@Controller("projects-admin/weddings/:projectId/run-of-show")
@UseGuards(WeddingDayGuard)
export class RunOfShowController {
  constructor(
    private readonly runOfShow: RunOfShow,
    private readonly cues: Cues,
    private readonly moves: CueMoves,
    private readonly sheets: Sheets,
    private readonly files: RunOfShowFiles,
  ) {}

  @Get()
  @RequirePermission(`${CUES}.read`, VENDORS_TOO)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.runOfShow.list(principal, access, projectId);
  }

  @Post("cues")
  @RequirePermission(`${CUES}.create`, HERE)
  @SelfAudited()
  add(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(cueCreateRequest) body: CueCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.cues.add(principal, access, projectId, body);
  }

  @Patch("cues/:cueId")
  @RequirePermission(`${CUES}.update`, VENDORS_TOO)
  @SelfAudited()
  change(
    @ZodParams(cueParam) at: CueAt,
    @ZodBody(cueUpdateRequest) body: CueUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.cues.change(principal, access, at, body);
  }

  // Whoever calls a cue may only read the sheet, so reading opens this and the service asks whose it is (§7).
  @Put("cues/:cueId/status")
  @RequirePermission(`${CUES}.read`, VENDORS_TOO)
  @SelfAudited()
  move(
    @ZodParams(cueParam) at: CueAt,
    @ZodBody(cueMoveRequest) body: CueMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.moves.move(principal, access, at, body);
  }

  @Delete("cues/:cueId")
  @RequirePermission(`${CUES}.delete`, HERE)
  @SelfAudited()
  remove(
    @ZodParams(cueParam) at: CueAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.cues.remove(principal, access, at);
  }

  @Post("functions/:functionId/from-programme")
  @RequirePermission(`${CUES}.create`, HERE)
  @SelfAudited()
  takeProgramme(
    @ZodParams(functionParam) at: SheetAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.sheets.takeProgramme(principal, access, at);
  }

  @Post("functions/:functionId/shift")
  @RequirePermission(`${CUES}.create`, HERE)
  @SelfAudited()
  shift(
    @ZodParams(functionParam) at: SheetAt,
    @ZodBody(cueShiftRequest) body: CueShiftRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.sheets.shift(principal, access, at, body);
  }

  @Post("functions/:functionId/versions")
  @RequirePermission(`${CUES}.create`, HERE)
  @SelfAudited()
  send(
    @ZodParams(functionParam) at: SheetAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingRunOfShow> {
    return this.sheets.send(principal, access, at);
  }
  /** The sheet as a PDF. A POST, because each link is a recorded access of its own, and a file may be made for it. */
  @Post("functions/:functionId/link")
  @HttpCode(201)
  @RequirePermission(`${CUES}.read`, VENDORS_TOO)
  @SelfAudited()
  link(
    @ZodParams(functionParam) at: SheetAt,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at);
  }
}
