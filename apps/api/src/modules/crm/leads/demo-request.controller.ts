import { Controller, HttpCode, Ip, Post } from "@nestjs/common";
import {
  demoCodeRequest,
  demoRequest,
  uuid,
  type DemoCodeRequest,
  type DemoCodeSent,
  type DemoOpened,
  type DemoRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import { AuditExempt, Public, SelfAudited } from "../../../policy/decorators.js";
import { DemoRequestService } from "./demo-request.service.js";

const requestParam = z.object({ requestId: uuid });
type RequestParam = z.infer<typeof requestParam>;

const MINUTE = 60_000;

/**
 * The demo asked for on the public website, which opens by itself (D-442). Public, and capped per visitor here on top of
 * the limits per number and email and the tries per code in the service. Failing closed: each request costs a bot check, a
 * lead and a message, so none runs uncounted.
 */
@Controller("crm/demo-requests")
export class DemoRequestController {
  constructor(private readonly demos: DemoRequestService) {}

  @Post()
  @Public()
  @RateLimit({ name: "crm.demo_request", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(201)
  @AuditExempt(
    "public anonymous request; the lead and the request row are the record, not a §9 internal-user action",
  )
  request(@ZodBody(demoRequest) body: DemoRequest, @Ip() ip: string): Promise<DemoCodeSent> {
    return this.demos.request(body, ip);
  }

  @Post(":requestId/code")
  @Public()
  @RateLimit({ name: "crm.demo_code", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @AuditExempt("sends another short-lived code for the same request; changes no business record")
  sendAgain(@ZodParams(requestParam) { requestId }: RequestParam): Promise<DemoCodeSent> {
    return this.demos.sendAgain(requestId);
  }

  @Post(":requestId/verify")
  @Public()
  @RateLimit({ name: "crm.demo_verify", limit: 20, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @SelfAudited()
  verify(
    @ZodParams(requestParam) { requestId }: RequestParam,
    @ZodBody(demoCodeRequest) { code }: DemoCodeRequest,
  ): Promise<DemoOpened> {
    return this.demos.verify(requestId, code);
  }
}
