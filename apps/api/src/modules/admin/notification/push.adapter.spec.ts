import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { DeliveryRefusedError, type NotificationDelivery } from "./notification.adapter.js";
import {
  DEVICE_GONE,
  PushNotificationAdapter,
  type PushDevice,
  type PushMessage,
  type PushOutcome,
  type SentPush,
} from "./push.adapter.js";

const PHONE: PushDevice = { id: "phone", token: "ExponentPushToken[phone]" };
const TABLET: PushDevice = { id: "tablet", token: "ExponentPushToken[tablet]" };
const DELIVERY: NotificationDelivery = {
  channel: "push",
  recipientType: "user",
  recipientId: "client-1",
  address: null,
  templateKey: "enquiry.status_changed",
  content: { kind: "push", title: "Your hotel request has an update", body: "Open it." },
  variables: {},
  notice: { id: "notice-1", entityType: "hotel_enquiry", entityId: "enquiry-1" },
};

const taken = (ticketId: string): PushOutcome => ({ ok: true, ticketId });
const refused = (code: string): PushOutcome => ({ ok: false, code });

function harness(
  devices: readonly PushDevice[],
  answer: readonly PushOutcome[] | Error,
  keep: () => void = () => undefined,
) {
  const { logger, entries } = createMemoryLogger();
  const requests: { tokens: readonly string[]; message: PushMessage }[] = [];
  const forgotten: string[] = [];
  const awaiting: SentPush[] = [];
  const adapter = new PushNotificationAdapter(
    {
      async send(tokens, message) {
        requests.push({ tokens, message });
        if (answer instanceof Error) throw answer;
        return answer;
      },
      receipts: async () => new Map(),
    },
    {
      devicesOf: async () => devices,
      forget: async (ids) => void forgotten.push(...ids),
      awaitReceipts: async (sent) => {
        keep();
        awaiting.push(...sent);
      },
    },
    logger,
  );
  return { adapter, requests, forgotten, awaiting, entries };
}

describe("push adapter (D-245)", () => {
  it("sends one notice to every phone, with what the app opens on a tap", async () => {
    const { adapter, requests, awaiting } = harness([PHONE, TABLET], [taken("t1"), taken("t2")]);
    expect(await adapter.send(DELIVERY)).toEqual({ providerRef: "t1" });
    expect(requests).toEqual([
      {
        tokens: [PHONE.token, TABLET.token],
        message: {
          title: "Your hotel request has an update",
          body: "Open it.",
          data: {
            templateKey: "enquiry.status_changed",
            entityType: "hotel_enquiry",
            entityId: "enquiry-1",
          },
          collapseId: "notice-1",
        },
      },
    ]);
    expect(awaiting).toEqual([
      { deviceId: "phone", ticketId: "t1" },
      { deviceId: "tablet", ticketId: "t2" },
    ]);
  });

  it("forgets a phone that is gone and counts as sent by the one that took it", async () => {
    const { adapter, forgotten } = harness([PHONE, TABLET], [refused(DEVICE_GONE), taken("t2")]);
    expect(await adapter.send(DELIVERY)).toEqual({ providerRef: "t2" });
    expect(forgotten).toEqual(["phone"]);
  });

  it("is a final no when every phone is gone, or none is registered", async () => {
    const gone = harness([PHONE], [refused(DEVICE_GONE)]);
    await expect(gone.adapter.send(DELIVERY)).rejects.toBeInstanceOf(DeliveryRefusedError);
    expect(gone.forgotten).toEqual(["phone"]);
    const none = harness([], []);
    await expect(none.adapter.send(DELIVERY)).rejects.toBeInstanceOf(DeliveryRefusedError);
    expect(none.requests).toEqual([]);
  });

  it("is retried after any other failure, without forgetting the phone", async () => {
    const limited = harness([PHONE], [refused("MessageRateExceeded")]);
    await expect(limited.adapter.send(DELIVERY)).rejects.toThrow("MessageRateExceeded");
    expect(limited.forgotten).toEqual([]);
    const failure = Object.assign(new Error(PHONE.token), { code: "push_network" });
    const outage = harness([PHONE], failure);
    const error = await outage.adapter.send(DELIVERY).catch((reason: unknown) => reason);
    expect(error).not.toBeInstanceOf(DeliveryRefusedError);
    expect(String(error)).toContain("push_network");
    expect(String(error)).not.toContain(PHONE.token);
  });

  it("is not sent again when its receipt could not be noted", async () => {
    const { adapter } = harness([PHONE], [taken("t1")], () => {
      throw new Error("database away");
    });
    expect(await adapter.send(DELIVERY)).toEqual({ providerRef: "t1" });
  });

  it("logs counts and codes, never a token", async () => {
    const { adapter, entries } = harness([PHONE, TABLET], [taken("t1"), refused("MessageTooBig")]);
    await adapter.send(DELIVERY);
    const logged = JSON.stringify(entries);
    expect(logged).toContain("MessageTooBig");
    expect(logged).not.toContain("ExponentPushToken");
  });
});
