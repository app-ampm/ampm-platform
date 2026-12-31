import { Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  clientRequestCreate,
  clientRequestListQuery,
  clientRequestMessageListQuery,
  clientRequestReply,
  uuid,
  type ClientRequestCounts,
  type ClientRequestCreate,
  type ClientRequestDetail,
  type ClientRequestList,
  type ClientRequestListQuery,
  type ClientRequestMessage,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestReply,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  AuditExempt,
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { FamilyRequestsService } from "./family-requests.service.js";

const requestParam = z.object({ requestId: uuid });
type RequestParam = z.infer<typeof requestParam>;

/**
 * What a family asks of AMPM (CP-36, CP-37), behind the `weddings` switch. Not permission-keyed, like the rest
 * of the portal: the service answers for the caller's own weddings and 404s everyone else.
 */
@Controller("client-requests")
@UseGuards(WeddingsFeatureGuard)
@RateLimit(CLIENT_READS)
@CallerChecked("every request is looked for among the weddings the caller belongs to", FAMILY)
export class FamilyRequestsController {
  constructor(private readonly requests: FamilyRequestsService) {}

  @Get()
  list(
    @ZodQuery(clientRequestListQuery) query: ClientRequestListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestList> {
    return this.requests.list(principal, query);
  }

  /** Declared before `:requestId`, so "counts" is never read as an id. */
  @Get("counts")
  counts(@CurrentPrincipal() principal: Principal): Promise<ClientRequestCounts> {
    return this.requests.counts(principal);
  }

  @Get(":requestId")
  get(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestDetail> {
    return this.requests.get(principal, requestId);
  }

  @Post()
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  create(
    @ZodBody(clientRequestCreate) body: ClientRequestCreate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestDetail> {
    return this.requests.create(principal, body);
  }

  @Get(":requestId/messages")
  messages(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodQuery(clientRequestMessageListQuery) query: ClientRequestMessageListQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestMessagePage> {
    return this.requests.messages(principal, requestId, query);
  }

  @Post(":requestId/messages")
  @HttpCode(201)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("a line of the thread is its own record; what it moves is audited by the service")
  reply(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(clientRequestReply) { body }: ClientRequestReply,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestMessage> {
    return this.requests.reply(principal, requestId, body);
  }

  @Post(":requestId/withdraw")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @SelfAudited()
  withdraw(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<ClientRequestDetail> {
    return this.requests.withdraw(principal, requestId);
  }
}
