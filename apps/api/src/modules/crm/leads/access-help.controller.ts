import { Controller, HttpCode, Ip, Post } from "@nestjs/common";
import { accessHelpRequest, type AccessHelpRequest, type AccessHelpResponse } from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../../common/zod.js";
import { AuditExempt, Public } from "../../../policy/decorators.js";
import { AccessHelpService } from "./access-help.service.js";

const TEN_MINUTES = 10 * 60_000;

/** AUTH-04 "Need access? Contact AMPM" from the sign-in screens (W6 slice 6a, D-230). */
@Controller("crm")
export class AccessHelpController {
  constructor(private readonly accessHelp: AccessHelpService) {}

  @Post("access-help")
  @Public()
  // Fails closed (D-149): each request costs a bot check, a lead and a notice to Sales. A person locked
  // out tries a few times at most; five a network in ten minutes leaves room for a shared office.
  @RateLimit({ name: "crm.access_help", limit: 5, windowMs: TEN_MINUTES, failClosed: true })
  @HttpCode(201)
  @AuditExempt(
    "public anonymous access-help request; the lead row and the Sales notice are the record, not a §9 internal-user action",
  )
  request(
    @ZodBody(accessHelpRequest) body: AccessHelpRequest,
    @Ip() ip: string,
  ): Promise<AccessHelpResponse> {
    return this.accessHelp.request(body, ip);
  }
}
