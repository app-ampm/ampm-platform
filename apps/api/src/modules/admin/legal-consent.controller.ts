import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  errors,
  legalConsentRequest,
  type LegalConsentRequest,
  type LegalConsentStatus,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../common/zod.js";
import { CallerChecked, CurrentPrincipal, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { LegalConsentService } from "./legal-consent.service.js";

/** The signed-in person's own user id; the system principal has no consent to give. */
function userIdOf(principal: Principal): string {
  if (principal.type === "system") throw errors.forbidden("The system has no consent");
  return principal.userId;
}

/**
 * The signed-in person's consent to the privacy notice and the terms (D-231): any authenticated
 * principal, about themselves only, so there is no id in the path.
 */
@Controller("me/legal-consent")
@CallerChecked(
  "everybody signed in, about their own consent: the caller's id is the only one it reads or writes",
)
export class LegalConsentController {
  constructor(private readonly consent: LegalConsentService) {}

  @Get()
  @RateLimit({ name: "me.legal_consent", limit: 60, windowMs: 60_000, failClosed: false })
  status(@CurrentPrincipal() principal: Principal): Promise<LegalConsentStatus> {
    return this.consent.status(userIdOf(principal));
  }

  @Post()
  @HttpCode(200)
  @RateLimit({ name: "me.legal_consent_accept", limit: 20, windowMs: 60_000, failClosed: true })
  @SelfAudited()
  accept(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(legalConsentRequest) body: LegalConsentRequest,
  ): Promise<LegalConsentStatus> {
    return this.consent.accept(userIdOf(principal), body);
  }
}
