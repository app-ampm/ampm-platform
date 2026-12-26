import { Controller, Get, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  incidentCreateRequest,
  incidentGiveRequest,
  incidentMoveRequest,
  incidentNoteRequest,
  incidentUpdateRequest,
  uuid,
  type IncidentCreateRequest,
  type IncidentGiveRequest,
  type IncidentMoveRequest,
  type IncidentNoteRequest,
  type IncidentUpdateRequest,
  type WeddingIncidents,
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
import { IncidentBoard } from "./incident-board.service.js";
import { INCIDENTS } from "./incident-keys.js";
import { IncidentMoves } from "./incident-moves.service.js";
import type { IncidentAt } from "./incident-record.service.js";
import { Incidents } from "./incidents.service.js";

const projectParam = z.object({ projectId: uuid });
type ProjectParam = z.infer<typeof projectParam>;
const incidentParam = z.object({ projectId: uuid, incidentId: uuid });

const HERE = { projectParam: "projectId" } as const;

/** What goes wrong at a wedding, who sees to it and what fixed it (TW-75, D-411), behind the `wedding_day` switch. */
@Controller("projects-admin/weddings/:projectId/incidents")
@UseGuards(WeddingDayGuard)
export class IncidentsController {
  constructor(
    private readonly board: IncidentBoard,
    private readonly incidents: Incidents,
    private readonly moves: IncidentMoves,
  ) {}

  @Get()
  @RequirePermission(`${INCIDENTS}.read`, HERE)
  list(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.board.list(principal, access, projectId);
  }

  @Post()
  @RequirePermission(`${INCIDENTS}.create`, HERE)
  @SelfAudited()
  report(
    @ZodParams(projectParam) { projectId }: ProjectParam,
    @ZodBody(incidentCreateRequest) body: IncidentCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.incidents.report(principal, access, projectId, body);
  }

  // Whoever has it may only read incidents, and says when they look again: the service asks whose it is.
  @Patch(":incidentId")
  @RequirePermission(`${INCIDENTS}.read`, HERE)
  @SelfAudited()
  change(
    @ZodParams(incidentParam) at: IncidentAt,
    @ZodBody(incidentUpdateRequest) body: IncidentUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.incidents.change(principal, access, at, body);
  }

  @Put(":incidentId/holder")
  @RequirePermission(`${INCIDENTS}.update`, HERE)
  @SelfAudited()
  give(
    @ZodParams(incidentParam) at: IncidentAt,
    @ZodBody(incidentGiveRequest) body: IncidentGiveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.moves.give(principal, access, at, body);
  }

  // Opens to whoever reads them, for whoever has one says where it is (§7).
  @Put(":incidentId/status")
  @RequirePermission(`${INCIDENTS}.read`, HERE)
  @SelfAudited()
  move(
    @ZodParams(incidentParam) at: IncidentAt,
    @ZodBody(incidentMoveRequest) body: IncidentMoveRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.moves.move(principal, access, at, body);
  }

  @Post(":incidentId/notes")
  @RequirePermission(`${INCIDENTS}.create`, HERE)
  @SelfAudited()
  note(
    @ZodParams(incidentParam) at: IncidentAt,
    @ZodBody(incidentNoteRequest) body: IncidentNoteRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<WeddingIncidents> {
    return this.incidents.note(principal, access, at, body);
  }
}
