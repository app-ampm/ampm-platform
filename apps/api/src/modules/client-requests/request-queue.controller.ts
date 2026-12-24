import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  clientRequestWriteDown,
  staffClientRequestCountsQuery,
  staffClientRequestListQuery,
  uuid,
  type ClientRequestAskers,
  type ClientRequestWriteDown,
  type StaffClientRequestCounts,
  type StaffClientRequestCountsQuery,
  type StaffClientRequestDetail,
  type StaffClientRequestList,
  type StaffClientRequestListQuery,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { RequestQueue } from "./request-queue.service.js";

const weddingQuery = z.object({ projectId: uuid }).strict();
type WeddingQuery = z.infer<typeof weddingQuery>;

const REQUESTS = "creative.client_requests";
/** A list is of what each caller reaches, which `requestScope` narrows it to. */
const REACHED = { acrossProjects: true, subject: "hotel" } as const;

/** The families' requests as the team's queue, and one written down for a family that called (TW-42, D-321). */
@Controller("client-requests-admin")
@UseGuards(WeddingsFeatureGuard)
export class RequestQueueController {
  constructor(private readonly queue: RequestQueue) {}

  @Get("requests")
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  list(
    @ZodQuery(staffClientRequestListQuery) query: StaffClientRequestListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestList> {
    return this.queue.list(principal, query);
  }

  /** The numbers above the queue and on the menu. */
  @Get("counts")
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  counts(
    @ZodQuery(staffClientRequestCountsQuery) { projectId }: StaffClientRequestCountsQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestCounts> {
    return this.queue.counts(principal, projectId);
  }

  /** Those of a wedding's family one can be written down for. */
  @Get("askers")
  @RequirePermission(`${REQUESTS}.create`, { acrossProjects: true })
  askers(
    @ZodQuery(weddingQuery) { projectId }: WeddingQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestAskers> {
    return this.queue.askers(principal, projectId);
  }

  @Post("requests")
  @HttpCode(201)
  @RequirePermission(`${REQUESTS}.create`, { acrossProjects: true })
  @SelfAudited()
  writeDown(
    @ZodBody(clientRequestWriteDown) body: ClientRequestWriteDown,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.queue.writeDown(principal, body);
  }
}
