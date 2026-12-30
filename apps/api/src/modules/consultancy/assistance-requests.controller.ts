import { Controller, Delete, Get, HttpCode, Post } from "@nestjs/common";
import {
  assistanceRequest,
  uuid,
  type AssistanceRequest,
  type AssistanceRequestResponse,
  type AssistanceServiceList,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams } from "../../common/zod.js";
import { AuditExempt, CallerChecked, CurrentPrincipal } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { AssistanceRequestsService } from "./assistance-requests.service.js";

const HOUR = 60 * 60 * 1000;

/**
 * CP-07 in full for the client (W5 slice 5c, D-227): the services it offers, the request for one or more
 * hotels (sent or kept a draft), and a draft discarded. Client and demo principals only, but for the
 * services' names, which staff who read enquiries see too (D-275); gated in the service; the enquiry rows and their events are the record.
 */
@Controller("consultancy")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "the plan of the caller, and a draft of their own account; the list of services also with the key to enquiries",
)
export class AssistanceRequestsController {
  constructor(private readonly requests: AssistanceRequestsService) {}

  @Get("assistance-services")
  services(@CurrentPrincipal() principal: Principal): Promise<AssistanceServiceList> {
    return this.requests.services(principal);
  }

  @Post("assistance-requests")
  @HttpCode(201)
  @RateLimit({
    name: "consultancy.assistance_request",
    limit: 20,
    perIpLimit: 60,
    windowMs: HOUR,
    failClosed: true,
  })
  @AuditExempt(
    "client/demo hotel-assistance request; the enquiry rows (or the Sales lead activity, P-7) are the record, not a §9 internal-user action",
  )
  request(
    @ZodBody(assistanceRequest) body: AssistanceRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<AssistanceRequestResponse> {
    return this.requests.request(principal, body);
  }

  @Delete("enquiries/:enquiryId/draft")
  @RateLimit(CLIENT_WRITES)
  @AuditExempt("client discards their own unsent draft; it was never sent to AMPM")
  async discard(
    @ZodParams(z.object({ enquiryId: uuid })) params: { enquiryId: string },
    @CurrentPrincipal() principal: Principal,
  ): Promise<{ id: string }> {
    await this.requests.discardDraft(principal, params.enquiryId);
    return { id: params.enquiryId };
  }
}
