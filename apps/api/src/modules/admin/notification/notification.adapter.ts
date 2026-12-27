import type {
  ExternalChannel,
  LogFields,
  Logger,
  RecipientType,
  RenderedContent,
} from "@ampm/core";

/** A provider-neutral delivery request for an external channel (in-app is delivered by the service). */
export interface NotificationDelivery {
  readonly channel: "email" | "whatsapp" | "sms" | "push";
  readonly recipientType: RecipientType;
  readonly recipientId: string;
  /**
   * The recipient's delivery address (the email for the email channel), resolved by the service: a user's
   * from their record, an external recipient's from the row (D-188 §5). Never logged.
   */
  readonly address: string | null;
  /** The email's Reply-To, when the notification was queued with one (D-188 §5). Never logged. */
  readonly replyTo?: string;
  readonly templateKey: string;
  /** The rendered, per-channel content (feature 5.2); the live adapter sends it, the stub ignores it. */
  readonly content: RenderedContent;
  /**
   * The values the template was rendered with, for a provider that sends a registered template and its
   * values instead of the text (an Indian SMS under DLT, D-147). Never logged: they may hold a code.
   */
  readonly variables: Readonly<Record<string, string>>;
  /** Which notice it is and what it is about: a push hands them to the app, which opens it (D-245). */
  readonly notice?: {
    readonly id: string;
    readonly entityType: string | null;
    readonly entityId: string | null;
  };
}

export interface NotificationResult {
  readonly providerRef: string;
}

/** One adapter per provider (api.md); business logic never imports a provider SDK. */
export interface NotificationAdapter {
  send(delivery: NotificationDelivery): Promise<NotificationResult>;
}

/**
 * The adapter chosen per channel; an unconfigured channel falls back to the console stub (5.3).
 * `isLive` says whether a channel reaches a real provider: a notice is routed to WhatsApp only while it
 * does, so no client's notice is lost to the stub (D-244), and a push is queued only while it does (D-245).
 */
export interface NotificationAdapters {
  for(channel: ExternalChannel): NotificationAdapter;
  isLive(channel: ExternalChannel): boolean;
  /**
   * The same after another look for keys, when there are none: the worker hears of keys pasted on the Developer page (D-436)
   * a few seconds after the API, which may have sent a message on its way by then.
   */
  isLiveNow(channel: ExternalChannel): Promise<boolean>;
}

/**
 * A provider's final no to one message (D-244): a WhatsApp template it rejected, or a number that is not
 * on WhatsApp. Retrying cannot help, so the send path sends the notice by email instead. `code` is the
 * provider's non-personal code; the message never carries the number or the values.
 */
export class DeliveryRefusedError extends Error {
  constructor(readonly code: string) {
    super(`delivery refused (${code})`);
    this.name = "DeliveryRefusedError";
  }
}

export const NOTIFICATION_ADAPTERS = Symbol("NOTIFICATION_ADAPTERS");

export type AdapterLogger = Pick<Logger, "info">;

/**
 * A provider error can echo the recipient address or the gateway/SMTP response; keep only its non-PII
 * code, so nothing personal reaches the logs or the job driver's error log (security.md). Shared by the
 * notification channel adapters (reuse-first, code.md).
 */
export function providerErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return "unknown";
}

/**
 * Development and tests, and the placeholder for an external channel whose provider is not configured
 * (email over SMTP, a DLT SMS provider, a WhatsApp provider once chosen (D-244), Expo push): it logs that a
 * delivery happened and returns a synthetic provider reference instead of sending anything. It logs
 * the channel and template only — never the body or the recipient (no personal data in logs,
 * security.md).
 */
export class ConsoleNotificationAdapter implements NotificationAdapter {
  constructor(private readonly logger: AdapterLogger) {}

  async send(delivery: NotificationDelivery): Promise<NotificationResult> {
    const fields: LogFields = { channel: delivery.channel, templateKey: delivery.templateKey };
    this.logger.info("notification.console_delivery", fields);
    return { providerRef: `console:${delivery.channel}:${delivery.templateKey}` };
  }
}
