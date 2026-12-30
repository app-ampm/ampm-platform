import { Controller, HttpCode, Post, UseInterceptors } from "@nestjs/common";
import {
  clientActivationConfirmRequest,
  clientCodeRequest,
  clientSignInRequest,
  demoEntryRequest,
  invitationTokenRequest,
  type ClientActivationCodeSent,
  type ClientActivationConfirmRequest,
  type ClientCodeRequest,
  type ClientCodeSent,
  type ClientSignInRequest,
  type DemoEntryRequest,
  type InvitationTokenRequest,
  type SignInGrant,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody } from "../../common/zod.js";
import { AuditExempt, Public, SelfAudited } from "../../policy/decorators.js";
import { ClientActivationService } from "./client-activation.service.js";
import { ClientSignInService } from "./client-sign-in.service.js";
import { DemoEntryService } from "./demo-entry.service.js";
import { BrowserKeyInterceptor } from "./browser-key.interceptor.js";
import { IssuedDeviceIdInterceptor } from "./issued-device-id.interceptor.js";

const MINUTE = 60_000;

/**
 * Client sign-in and activation by a one-time code sent to the mobile and the email on file (D-147, D-442), and the way
 * from the website into a demo that was just opened. Public, capped per client address here, on top of the limits per
 * number and email and the per-code tries in the services.
 */
@Controller("auth")
@UseInterceptors(IssuedDeviceIdInterceptor, BrowserKeyInterceptor)
export class ClientSignInController {
  constructor(
    private readonly signIns: ClientSignInService,
    private readonly activation: ClientActivationService,
    private readonly demoEntry: DemoEntryService,
  ) {}

  @Post("client/code")
  @Public()
  @RateLimit({ name: "auth.client_code", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @AuditExempt(
    "issues a short-lived sign-in code and queues its messages; changes no business record",
  )
  requestCode(@ZodBody(clientCodeRequest) body: ClientCodeRequest): Promise<ClientCodeSent> {
    return this.signIns.requestCode(body);
  }

  @Post("client/sign-in")
  @Public()
  @RateLimit({ name: "auth.client_sign_in", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @AuditExempt("issues an access token; the session it opens is audited when it opens")
  signIn(@ZodBody(clientSignInRequest) body: ClientSignInRequest): Promise<SignInGrant> {
    return this.signIns.signIn(body);
  }

  @Post("demo/enter")
  @Public()
  @RateLimit({ name: "auth.demo_enter", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @AuditExempt("issues an access token; the session it opens is audited when it opens")
  enterDemo(@ZodBody(demoEntryRequest) body: DemoEntryRequest): Promise<SignInGrant> {
    return this.demoEntry.enter(body);
  }

  @Post("activation/client/code")
  @Public()
  @RateLimit({ name: "auth.client_activation_code", limit: 10, windowMs: MINUTE, failClosed: true })
  @HttpCode(200)
  @AuditExempt(
    "issues a short-lived activation code and queues its messages; changes no business record",
  )
  sendActivationCode(
    @ZodBody(invitationTokenRequest) body: InvitationTokenRequest,
  ): Promise<ClientActivationCodeSent> {
    return this.activation.sendCode(body);
  }

  @Post("activation/client/confirm")
  @Public()
  @RateLimit({
    name: "auth.client_activation_confirm",
    limit: 10,
    windowMs: MINUTE,
    failClosed: true,
  })
  @HttpCode(200)
  @SelfAudited()
  confirmActivation(
    @ZodBody(clientActivationConfirmRequest) body: ClientActivationConfirmRequest,
  ): Promise<SignInGrant> {
    return this.activation.confirm(body);
  }
}
