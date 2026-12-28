import { errors, type LogFields } from "@ampm/core";

import {
  type AdapterLogger,
  DeliveryRefusedError,
  type NotificationAdapter,
  type NotificationDelivery,
  type NotificationResult,
  providerErrorCode,
} from "./notification.adapter.js";

/** One WhatsApp template message for a transport: the number, the approved template and its values. */
export interface WhatsappTemplateMessage {
  /** E.164, e.g. "+919876543210". */
  readonly to: string;
  /** The template's name as approved on AMPM's WhatsApp Business account (`providerTemplateId`). */
  readonly templateName: string;
  /** The template's values in its placeholder order ({{1}}, {{2}}, …). */
  readonly params: readonly string[];
  /** What the button under the message copies: an authentication template's code, which Meta wants twice (D-442). */
  readonly copyCode?: string;
  /** The notification's template, for a transport that keeps its own per-template settings. */
  readonly templateKey: string;
}

/**
 * The provider behind WhatsApp (D-244): Meta's own Cloud API (T-4, D-438, `whatsapp-cloud.transport.ts`). Another
 * provider would be one more transport, and the adapter, the routing and the fallback stay as they are. A transport must:
 * - resolve a non-empty provider reference once the provider accepted the message;
 * - throw `WhatsappProviderError` with `permanent: true` when the provider says no for good (the template
 *   is not approved or was paused, the number is not on WhatsApp, the person blocked the business), so
 *   the notice goes by email at once;
 * - throw anything else for a failure that may pass (a timeout, a rate limit, a 5xx), which is retried;
 * - never put the number, the values or a key in an error.
 */
export interface WhatsappTransport {
  sendTemplate(message: WhatsappTemplateMessage): Promise<{ readonly providerRef: string }>;
}

/** A provider failure as a bare code, permanent or not (see `WhatsappTransport`). */
export class WhatsappProviderError extends Error {
  constructor(
    readonly code: string,
    readonly permanent: boolean,
  ) {
    super(code);
    this.name = "WhatsappProviderError";
  }
}

/** Whether a transport failure is the provider's final no to this message. */
function isPermanent(error: unknown): boolean {
  return error instanceof WhatsappProviderError && error.permanent;
}

/**
 * The live WhatsApp adapter (D-244): sends a notice's approved template and values through the injected
 * transport. A permanent refusal becomes `DeliveryRefusedError`, which the send path answers with an
 * email; any other failure is retried and, once every attempt failed, also ends in an email. Logs the
 * channel, template and provider reference only, never the number or the values (security.md).
 *
 *   const whatsapp = new TemplateWhatsappAdapter(transport, logger);
 */
export class TemplateWhatsappAdapter implements NotificationAdapter {
  constructor(
    private readonly transport: WhatsappTransport,
    private readonly logger: AdapterLogger,
  ) {}

  async send(delivery: NotificationDelivery): Promise<NotificationResult> {
    if (delivery.content.kind !== "whatsapp" || !delivery.address) {
      throw errors.internal("whatsapp delivery needs a resolved number and a rendered template");
    }
    let providerRef: string;
    try {
      ({ providerRef } = await this.transport.sendTemplate({
        to: delivery.address,
        templateName: delivery.content.providerTemplateId,
        params: delivery.content.params,
        ...(delivery.content.copyCode === undefined ? {} : { copyCode: delivery.content.copyCode }),
        templateKey: delivery.templateKey,
      }));
    } catch (error) {
      const code = providerErrorCode(error);
      if (isPermanent(error)) throw new DeliveryRefusedError(code);
      throw errors.internal(`whatsapp delivery failed (${code})`);
    }
    const fields: LogFields = {
      channel: delivery.channel,
      templateKey: delivery.templateKey,
      providerRef,
    };
    this.logger.info("notification.whatsapp_sent", fields);
    return { providerRef };
  }
}
