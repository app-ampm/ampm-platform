import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  clientRequestMessageListQuery,
  clientRequestMoveRequest,
  uuid,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestMoveRequest,
  type StaffClientRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { TeamRequestsService } from "./team-requests.service.js";

const requestParam = z.object({ requestId: uuid });
type RequestParam = z.infer<typeof requestParam>;

const REQUESTS = "creative.client_requests";
/**
 * A request is found by its own id, so `requestScope` keeps each caller to those they reach: their weddings',
 * and for the Hotel team those about a hotel.
 */
const REACHED = { acrossProjects: true, subject: "hotel" } as const;

/**
 * A family's request as the team works on it (TW-42), behind the `weddings` switch (permission-matrix §5.9).
 * The guard asks only whether the caller works with requests at all; `requestScope` says which.
 */
@Controller("client-requests-admin/requests/:requestId")
@UseGuards(WeddingsFeatureGuard)
export class TeamRequestsController {
  constructor(private readonly requests: TeamRequestsService) {}

  @Get()
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  get(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequest> {
    return this.requests.get(principal, requestId);
  }

  @Get("messages")
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  messages(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodQuery(clientRequestMessageListQuery) query: ClientRequestMessageListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestMessagePage> {
    return this.requests.messages(principal, requestId, query);
  }

  /** Takes it on, or over. */
  @Post("take")
  @HttpCode(200)
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  take(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequest> {
    return this.requests.take(principal, requestId);
  }

  /** Asks the family back, answers, says yes or no, or marks it done (permission-matrix §7). */
  @Post("status")
  @HttpCode(200)
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  move(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestMoveRequest) body: ClientRequestMoveRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequest> {
    return this.requests.move(principal, requestId, body);
  }
}
