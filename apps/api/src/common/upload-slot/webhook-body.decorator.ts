import { applyDecorators, Injectable, UseInterceptors } from "@nestjs/common";

import { AppLogger } from "../logger.service.js";
import { RateLimit, type RateLimitOptions } from "../rate-limit/rate-limit.decorator.js";
import { UploadSlotInterceptor } from "./upload-slot.interceptor.js";
import { WebhookSlots } from "./upload-slots.js";

/** Takes a webhook's slot after the guards, and before its handler reads a byte, as an upload takes one of its own. */
@Injectable()
export class WebhookSlotInterceptor extends UploadSlotInterceptor {
  constructor(slots: WebhookSlots, logger: AppLogger) {
    super(slots, logger);
  }
}

/**
 * Marks a provider's webhook whose body is too big for the JSON parser, so that it reads its own (D-439). Whoever calls has
 * proven nothing before the signature over that body is checked, so what bounds the memory is the slot, and not the rate
 * limit, which may fail open. With no slot free the answer is a 503, and the provider comes again.
 *
 * @example
 * \@Post("webhooks/whatsapp")
 * \@Public()
 * \@WebhookBodyRoute({ name: "notification.webhook.whatsapp", limit: 1500, windowMs: 60_000, failClosed: false })
 */
export const WebhookBodyRoute = (limit: RateLimitOptions) =>
  applyDecorators(RateLimit(limit), UseInterceptors(WebhookSlotInterceptor));
