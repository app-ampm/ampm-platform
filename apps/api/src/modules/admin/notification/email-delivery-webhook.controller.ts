import {
  Controller,
  Headers,
  HttpCode,
  Inject,
  Post,
  Req,
  type RawBodyRequest,
} from "@nestjs/common";
import { errors } from "@ampm/core";
import type { Request } from "express";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { verifySvixSignature } from "../../../common/webhooks/svix-signature.js";
import { ENV, type Env } from "../../../env.js";
import { AuditExempt, Public } from "../../../policy/decorators.js";
import { EmailDeliveryService } from "./email-delivery.service.js";

/**
 * Resend's webhook for email delivery reports (W2 slice 2d, D-213). Authenticated by its Svix signature
 * over the RAW bytes, not a session, so it is `@Public()` and rate-limited; a missing secret, a bad or
 * stale signature is a 401 that writes nothing. The stored event and the suppression row are the
 * record, so the route is `@AuditExempt`. Its limit fails open like the payment webhook's (D-149): a
 * bounce must reach AMPM while the limiter is down, and the signature is the gate.
 */
@Controller("notifications")
export class EmailDeliveryWebhookController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly delivery: EmailDeliveryService,
  ) {}

  @Post("webhooks/resend")
  @Public()
  @RateLimit({
    name: "notification.webhook.resend",
    limit: 300,
    windowMs: 60_000,
    failClosed: false,
  })
  @AuditExempt(
    "provider webhook authenticated by signature; the stored event and suppression are the record",
  )
  @HttpCode(200)
  async resend(
    @Req() req: RawBodyRequest<Request>,
    @Headers("svix-id") id: string | undefined,
    @Headers("svix-timestamp") timestamp: string | undefined,
    @Headers("svix-signature") signature: string | undefined,
  ): Promise<{ received: true }> {
    const secret = this.env.RESEND_WEBHOOK_SECRET;
    const rawBody = req.rawBody;
    const headers = { id, timestamp, signature };
    if (!secret || !rawBody || !id || !verifySvixSignature(secret, headers, rawBody, new Date())) {
      throw errors.unauthenticated("invalid webhook signature");
    }
    if (id.length > 255) throw errors.validation([{ path: "svix-id", message: "too long" }]);
    await this.delivery.ingest(rawBody, id);
    return { received: true };
  }
}
