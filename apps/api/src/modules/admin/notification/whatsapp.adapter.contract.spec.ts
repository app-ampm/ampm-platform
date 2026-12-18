import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { DeliveryRefusedError, type NotificationDelivery } from "./notification.adapter.js";
import {
  TemplateWhatsappAdapter,
  WhatsappProviderError,
  type WhatsappTemplateMessage,
  type WhatsappTransport,
} from "./whatsapp.adapter.js";

/*
 * The WhatsApp adapter's contract (D-244), offline: what a transport is handed, how its answers and its
 * failures come back, and that nothing personal reaches a log or an error. No provider is chosen yet
 * (T-4); the provider's own transport adds its request-shape tests, as sms-transports.contract.spec.ts
 * does for SMS, and a live check against its sandbox once AMPM's account exists.
 */

const NUMBER = "+919876543210";
const PARAMS = ["Ananya", "Ritu", "Menus", "https://app.example.test/portal/chat/c-1"];
const SECRETS = ["9876543210", "Ananya", "portal/chat/c-1"];

const DELIVERY: NotificationDelivery = {
  channel: "whatsapp",
  recipientType: "user",
  recipientId: "client-1",
  address: NUMBER,
  templateKey: "chat.message",
  content: { kind: "whatsapp", providerTemplateId: "ampm_chat_reply", params: PARAMS },
  variables: {},
};

/** A transport that records each message and answers as told. */
function transport(answer: () => Promise<{ providerRef: string }>) {
  const messages: WhatsappTemplateMessage[] = [];
  const fake: WhatsappTransport = {
    async sendTemplate(message) {
      messages.push(message);
      return answer();
    },
  };
  return { fake, messages };
}

function adapterWith(fake: WhatsappTransport) {
  const { logger, entries } = createMemoryLogger();
  return { adapter: new TemplateWhatsappAdapter(fake, logger), entries };
}

/** The error a send ends in, after checking it carries none of the personal values. */
async function failureOf(work: Promise<unknown>): Promise<unknown> {
  const error = await work.then(
    () => null,
    (caught: unknown) => caught,
  );
  const text = error instanceof Error ? `${error.message} ${String(error.stack)}` : "";
  for (const secret of SECRETS) expect(text).not.toContain(secret);
  return error;
}

describe("TemplateWhatsappAdapter contract (D-244)", () => {
  it("hands the transport the number, the approved template and its values in order", async () => {
    const { fake, messages } = transport(async () => ({ providerRef: "wamid.1" }));
    const { adapter } = adapterWith(fake);
    await expect(adapter.send(DELIVERY)).resolves.toEqual({ providerRef: "wamid.1" });
    expect(messages).toEqual([
      { to: NUMBER, templateName: "ampm_chat_reply", params: PARAMS, templateKey: "chat.message" },
    ]);
  });

  it("logs the template and the provider's reference, never the number or the values", async () => {
    const { fake } = transport(async () => ({ providerRef: "wamid.1" }));
    const { adapter, entries } = adapterWith(fake);
    await adapter.send(DELIVERY);
    const logged = JSON.stringify(entries);
    expect(logged).toContain("notification.whatsapp_sent");
    expect(logged).toContain("wamid.1");
    for (const secret of SECRETS) expect(logged).not.toContain(secret);
  });

  it("turns the provider's final no into a refusal, which the send path answers by email", async () => {
    const { fake } = transport(async () => {
      throw new WhatsappProviderError("template_paused", true);
    });
    const error = await failureOf(adapterWith(fake).adapter.send(DELIVERY));
    expect(error).toBeInstanceOf(DeliveryRefusedError);
    expect(error instanceof DeliveryRefusedError ? error.code : "").toBe("template_paused");
  });

  it("lets a passing failure be retried, keeping only its code", async () => {
    const { fake } = transport(async () => {
      throw new WhatsappProviderError("whatsapp_429", false);
    });
    const error = await failureOf(adapterWith(fake).adapter.send(DELIVERY));
    expect(error).not.toBeInstanceOf(DeliveryRefusedError);
    expect(error instanceof Error ? error.message : "").toContain("whatsapp_429");
  });

  it("drops what a raw provider error says, which may echo the number", async () => {
    const { fake } = transport(async () => {
      throw new Error(`no WhatsApp account for ${NUMBER}`);
    });
    const error = await failureOf(adapterWith(fake).adapter.send(DELIVERY));
    expect(error instanceof Error ? error.message : "").toContain("unknown");
  });

  it("refuses a delivery with no number or no WhatsApp content before calling the provider", async () => {
    const { fake, messages } = transport(async () => ({ providerRef: "wamid.1" }));
    const { adapter } = adapterWith(fake);
    await expect(adapter.send({ ...DELIVERY, address: null })).rejects.toThrow(/needs a resolved/);
    await expect(
      adapter.send({ ...DELIVERY, content: { kind: "sms", text: "hello" } }),
    ).rejects.toThrow(/needs a resolved/);
    expect(messages).toEqual([]);
  });
});
