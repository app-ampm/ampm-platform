import { errors, type LogFields } from "@ampm/core";

import {
  type AdapterLogger,
  DeliveryRefusedError,
  type NotificationAdapter,
  type NotificationDelivery,
  type NotificationResult,
  providerErrorCode,
} from "./notification.adapter.js";

/** A phone registered for a person's pushes: its row and Expo's token for it. */
export interface PushDevice {
  readonly id: string;
  readonly token: string;
}

/** A push the provider accepted for a phone, whose receipt is still to be read. */
export interface SentPush {
  readonly deviceId: string;
  readonly ticketId: string;
}

/**
 * The phones the push adapter reads and tidies. Every other channel is handed one address; a person has
 * several phones, and the provider's answer says which of them are gone.
 */
export interface PushDeviceStore {
  devicesOf(userId: string): Promise<readonly PushDevice[]>;
  forget(deviceIds: readonly string[]): Promise<void>;
  awaitReceipts(sent: readonly SentPush[]): Promise<void>;
}

/** One push, the same for each of a person's phones. */
export interface PushMessage {
  readonly title: string;
  readonly body: string;
  /** What the app opens on a tap: the notice's template key and its subject's type and id. */
  readonly data: Readonly<Record<string, string>>;
  /** Repeats of a notice (a retry after a timeout) replace it on the phone instead of adding one. */
  readonly collapseId?: string;
}

/** The provider's answer for one phone: accepted, or refused with its code. */
export type PushOutcome =
  { readonly ok: true; readonly ticketId: string } | { readonly ok: false; readonly code: string };

/** The code for a phone that is gone: the app was removed, or its notifications turned off. */
export const DEVICE_GONE = "DeviceNotRegistered";

/**
 * The provider behind push (D-245). A transport answers `send` in the order of the tokens, reads the
 * receipts of earlier pushes (an id with none yet is left out), and throws an error holding a bare code,
 * never a token or the text, when the whole request failed.
 */
export interface PushTransport {
  send(tokens: readonly string[], message: PushMessage): Promise<readonly PushOutcome[]>;
  receipts(ticketIds: readonly string[]): Promise<ReadonlyMap<string, PushOutcome>>;
}

/** The provider as the settings have it at the moment of asking, or null while there is none (D-436). */
export type PushTransportNow = () => PushTransport | null;

function messageOf(delivery: NotificationDelivery): PushMessage {
  if (delivery.content.kind !== "push") throw errors.internal("push needs a rendered push");
  const { notice } = delivery;
  return {
    title: delivery.content.title,
    body: delivery.content.body,
    data: {
      templateKey: delivery.templateKey,
      ...(notice?.entityType ? { entityType: notice.entityType } : {}),
      ...(notice?.entityId ? { entityId: notice.entityId } : {}),
    },
    ...(notice ? { collapseId: notice.id } : {}),
  };
}

/**
 * The live push adapter (D-245): one push to each of the person's phones through the injected transport.
 * A phone the provider reports gone is forgotten. It counts as sent once one phone took it; when none is
 * left to try it is a final no (`DeliveryRefusedError`), and any other failure is retried. Logs counts,
 * the template and bare codes only, never a token or the text (security.md).
 *
 *   const push = new PushNotificationAdapter(transport, devices, logger);
 */
export class PushNotificationAdapter implements NotificationAdapter {
  constructor(
    private readonly transport: PushTransport,
    private readonly devices: PushDeviceStore,
    private readonly logger: AdapterLogger,
  ) {}

  async send(delivery: NotificationDelivery): Promise<NotificationResult> {
    const message = messageOf(delivery);
    const devices = await this.devices.devicesOf(delivery.recipientId);
    if (devices.length === 0) throw new DeliveryRefusedError("no_device");
    const outcomes = await this.request(devices, message);

    const sent: SentPush[] = [];
    const gone: string[] = [];
    const codes: string[] = [];
    devices.forEach((device, index) => {
      const outcome = outcomes[index];
      if (outcome?.ok) sent.push({ deviceId: device.id, ticketId: outcome.ticketId });
      else if (outcome?.code === DEVICE_GONE) gone.push(device.id);
      else codes.push(outcome?.code ?? "no_ticket");
    });
    await this.devices.forget(gone);
    const [first] = sent;
    if (!first) {
      if (codes.length === 0) throw new DeliveryRefusedError(DEVICE_GONE);
      throw errors.internal(`push delivery failed (${codes[0]})`);
    }
    await this.remember(sent);
    this.log(delivery, sent.length, gone.length, codes);
    return { providerRef: first.ticketId };
  }

  private async request(
    devices: readonly PushDevice[],
    message: PushMessage,
  ): Promise<readonly PushOutcome[]> {
    try {
      return await this.transport.send(
        devices.map((device) => device.token),
        message,
      );
    } catch (error) {
      throw errors.internal(`push delivery failed (${providerErrorCode(error)})`);
    }
  }

  /** The push has gone, so failing to note its receipt must not send it again. */
  private async remember(sent: readonly SentPush[]): Promise<void> {
    try {
      await this.devices.awaitReceipts(sent);
    } catch {
      this.logger.info("notification.push_receipts_not_kept", { phones: sent.length });
    }
  }

  private log(delivery: NotificationDelivery, sent: number, gone: number, codes: string[]): void {
    const fields: LogFields = { templateKey: delivery.templateKey, sent, gone };
    this.logger.info("notification.push_sent", {
      ...fields,
      ...(codes.length > 0 ? { failed: codes.join(",") } : {}),
    });
  }
}
