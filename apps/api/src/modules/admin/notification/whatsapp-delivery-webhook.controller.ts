import { Controller, Get, Headers, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import { errors } from "@ampm/core";
import type { Request, Response } from "express";
import { z } from "zod";

import { readBoundedBody } from "../../../common/bounded-body.js";
import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { WebhookBodyRoute } from "../../../common/upload-slot/webhook-body.decorator.js";
import {
  isMetaSignature,
  isSameToken,
  verifyMetaSignature,
} from "../../../common/webhooks/meta-signature.js";
import { ZodQuery } from "../../../common/zod.js";
import { ENV, type Env } from "../../../env.js";
import { AuditExempt, Public } from "../../../policy/decorators.js";
import { WhatsappDeliveryService } from "./whatsapp-delivery.service.js";

/** What Meta asks before it takes the address: to be given its number back by whoever knows the word. */
const registration = z.object({
  "hub.mode": z.literal("subscribe"),
  "hub.verify_token": z.string().min(1).max(600),
  "hub.challenge": z.string().regex(/^[\w-]{1,128}$/),
});

/** The most Meta sends at once: up to 1,000 updates, 3 MB. It is read here, once a slot is taken, and not by the JSON parser. */
const BODY = {
  limitBytes: 3 * 1024 * 1024,
  contentTypes: ["application/json"],
  mayBeUnsized: true,
  deadlineMs: 5_000,
} as const;

/**
 * Meta's webhook for what became of a WhatsApp message (D-439), at `WHATSAPP_WEBHOOK_PATH`. A session proves nothing here,
 * so both routes are `@Public()` and rate-limited: the verify token opens the first, and the app secret signs each request
 * of the second over its RAW bytes. Without them, or with a wrong one, the answer is a 401 and nothing is written. The
 * stored report and the message's row are the record, so the route is `@AuditExempt`. The limits fail open as the other
 * webhooks' do (D-149), and leave room for three reports on each message of the guests' fastest sending; what bounds the
 * memory a stranger can take is the slot (`@WebhookBodyRoute`).
 */
@Controller("notifications")
export class WhatsappDeliveryWebhookController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly delivery: WhatsappDeliveryService,
  ) {}

  /** Asked once, when the address is entered at Meta. */
  @Get("webhooks/whatsapp")
  @Public()
  @RateLimit({
    name: "notification.webhook.whatsapp.register",
    limit: 30,
    windowMs: 60_000,
    failClosed: false,
  })
  register(@ZodQuery(registration) query: z.infer<typeof registration>, @Res() res: Response) {
    const token = this.env.WHATSAPP_VERIFY_TOKEN;
    if (!token || !isSameToken(token, query["hub.verify_token"])) {
      throw errors.unauthenticated("invalid verify token");
    }
    res.type("text/plain").send(query["hub.challenge"]);
  }

  @Post("webhooks/whatsapp")
  @Public()
  @WebhookBodyRoute({
    name: "notification.webhook.whatsapp",
    limit: 1500,
    windowMs: 60_000,
    failClosed: false,
  })
  @AuditExempt(
    "provider webhook authenticated by signature; the stored report and the message's row are the record",
  )
  @HttpCode(200)
  async report(
    @Req() req: Request,
    @Headers("x-hub-signature-256") signature: string | undefined,
  ): Promise<{ received: true }> {
    const secret = this.env.WHATSAPP_APP_SECRET;
    if (!secret || !isMetaSignature(signature))
      throw errors.unauthenticated("invalid webhook signature");
    const rawBody = await readBoundedBody(req, BODY);
    if (!verifyMetaSignature(secret, signature, rawBody)) {
      throw errors.unauthenticated("invalid webhook signature");
    }
    await this.delivery.ingest(rawBody);
    return { received: true };
  }
}
