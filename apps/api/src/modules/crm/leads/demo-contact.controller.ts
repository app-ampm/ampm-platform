import { Controller, HttpCode, Post } from "@nestjs/common";
import { demoContactRequest, type DemoContactRequest, type DemoContactResponse } from "@ampm/core";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../../common/zod.js";
import {
  CallerChecked,
  CurrentPrincipal,
  FAMILY,
  SelfAudited,
} from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { DemoContactService } from "./demo-contact.service.js";

const HOUR = 60 * 60_000;

/**
 * "Talk to AMPM" from the demo (DM-01, D-206). The demo principal is checked in the service (denial is
 * absence), the way the client portal checks its client. Capped per prospect and per network, since
 * every request emails Sales; the service writes the audit (`@SelfAudited`).
 */
@Controller("crm/demo")
@CallerChecked("a demo prospect, about the enquiry that their own demo came from", FAMILY)
export class DemoContactController {
  constructor(private readonly contacts: DemoContactService) {}

  @Post("contact")
  @HttpCode(201)
  @RateLimit({
    name: "crm.demo.contact",
    limit: 5,
    perIpLimit: 20,
    windowMs: HOUR,
    failClosed: true,
  })
  @SelfAudited()
  contact(
    @ZodBody(demoContactRequest) body: DemoContactRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DemoContactResponse> {
    return this.contacts.contact(principal, body);
  }
}
