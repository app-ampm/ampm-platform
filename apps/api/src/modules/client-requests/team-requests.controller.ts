import { Controller, Get, HttpCode, Patch, Post, Put, UseGuards } from "@nestjs/common";
import {
  clientRequestCorrect,
  clientRequestCostRequest,
  clientRequestGive,
  clientRequestMessageListQuery,
  clientRequestMoveRequest,
  clientRequestNoteCreate,
  clientRequestReply,
  uuid,
  type ClientRequestCorrect,
  type ClientRequestCostRequest,
  type ClientRequestGive,
  type ClientRequestMessage,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestMoveRequest,
  type ClientRequestNote,
  type ClientRequestNoteCreate,
  type ClientRequestNotePage,
  type ClientRequestPeople,
  type ClientRequestReply,
  type StaffClientRequestDetail,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { RequestCosts } from "./request-costs.service.js";
import { RequestHolding } from "./request-holding.service.js";
import { RequestNotes } from "./request-notes.service.js";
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
  constructor(
    private readonly requests: TeamRequestsService,
    private readonly holding: RequestHolding,
    private readonly internal: RequestNotes,
    private readonly costs: RequestCosts,
  ) {}

  @Get()
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  get(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.requests.get(principal, requestId);
  }

  /** Puts right what it is called, its kind and what it is about. */
  @Patch()
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  correct(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestCorrect) body: ClientRequestCorrect,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.holding.correct(principal, requestId, body);
  }

  /** Says what a change would cost the family, and on which line of its budget. */
  @Put("cost")
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  cost(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestCostRequest) body: ClientRequestCostRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.costs.set(principal, requestId, body);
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

  /** Writes to the family, and leaves it where it stands. */
  @Post("messages")
  @HttpCode(201)
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @AuditExempt("a line of the thread is its own record: who wrote it, when, and what it says")
  write(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestReply) { body }: ClientRequestReply,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestMessage> {
    return this.requests.write(principal, requestId, body);
  }

  /** What the team says among itself about it. */
  @Get("notes")
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  notes(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodQuery(clientRequestMessageListQuery) query: ClientRequestMessageListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestNotePage> {
    return this.internal.list(principal, requestId, query);
  }

  @Post("notes")
  @HttpCode(201)
  @RequirePermission(`${REQUESTS}.read`, REACHED)
  @AuditExempt("a note is its own append-only record: who wrote it, when, and what it says")
  note(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestNoteCreate) { body }: ClientRequestNoteCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestNote> {
    return this.internal.add(principal, requestId, body);
  }

  /** Takes it on, or over. */
  @Post("take")
  @HttpCode(200)
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  take(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.holding.take(principal, requestId);
  }

  /** Who it can be given to. */
  @Get("people")
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  people(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestPeople> {
    return this.holding.people(principal, requestId);
  }

  @Post("give")
  @HttpCode(200)
  @RequirePermission(`${REQUESTS}.update`, REACHED)
  @SelfAudited()
  give(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestGive) { userId }: ClientRequestGive,
    @CurrentPrincipal() principal: Principal,
  ): Promise<StaffClientRequestDetail> {
    return this.holding.give(principal, requestId, userId);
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
  ): Promise<StaffClientRequestDetail> {
    return this.requests.move(principal, requestId, body);
  }
}
