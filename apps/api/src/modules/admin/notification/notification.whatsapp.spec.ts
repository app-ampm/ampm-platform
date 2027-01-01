import { describe, expect, it } from "vitest";

import { FakeNotificationRepository, makeService } from "../../../../test/notification-fakes.js";
import {
  DeliveryRefusedError,
  type NotificationAdapter,
  type NotificationDelivery,
} from "./notification.adapter.js";

const CLIENT = "client-1";
const VARIABLES = {
  name: "Ananya",
  sender: "Ritu",
  subject: "Menus",
  conversationUrl: "https://app.example.test/portal/chat/c-1",
};

const REPLY = {
  recipientType: "user",
  recipientId: CLIENT,
  channel: "whatsapp",
  eventType: "chat.message",
  templateKey: "chat.message",
  entityType: "conversation",
  entityId: "c-1",
  variables: VARIABLES,
} as const;

const CODE = {
  recipientType: "external",
  recipientId: "r-1",
  recipientAddress: "+447911123456",
  channel: "whatsapp",
  eventType: "auth.client_otp",
  templateKey: "auth.client_otp",
  variables: { code: "482913" },
  required: true,
} as const;

/** An adapter that records every delivery and answers WhatsApp as told. */
function recorder(whatsapp: "send" | "refuse" | "fail" = "send") {
  const sent: NotificationDelivery[] = [];
  const adapter: NotificationAdapter = {
    async send(delivery) {
      if (delivery.channel === "whatsapp" && whatsapp === "refuse") {
        throw new DeliveryRefusedError("template_rejected");
      }
      if (delivery.channel === "whatsapp" && whatsapp === "fail") throw new Error("timeout");
      sent.push(delivery);
      return { providerRef: `ref-${sent.length}` };
    },
  };
  return { adapter, sent };
}

function chatReply(repo: FakeNotificationRepository, adapter: NotificationAdapter, live: boolean) {
  return makeService(repo, { adapter, live: live ? ["whatsapp"] : [] }).queue(REPLY);
}

function channels(repo: FakeNotificationRepository): string[] {
  return [...repo.rows.values()].map((row) => `${row.channel}:${row.status}`);
}

describe("WhatsApp notices (D-244)", () => {
  it("go by email while no WhatsApp provider is live, even to a client who opted in", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter, sent } = recorder();
    await chatReply(repo, adapter, false);
    expect(channels(repo)).toEqual(["email:sent"]);
    expect(sent[0]?.content.kind).toBe("email");
  });

  it("go by WhatsApp to an opted-in client once live: the approved template, its values, the mobile", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter, sent } = recorder();
    await chatReply(repo, adapter, true);
    expect(channels(repo)).toEqual(["whatsapp:sent"]);
    expect(sent[0]).toMatchObject({
      channel: "whatsapp",
      address: "+919876543210",
      content: {
        kind: "whatsapp",
        providerTemplateId: "ampm_chat_reply",
        params: ["Ananya", "Ritu", "Menus", "https://app.example.test/portal/chat/c-1"],
      },
    });
  });

  it("go by email when the keys are gone by the time one is sent (D-436)", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter, sent } = recorder();
    const service = makeService(repo, { adapter, live: ["whatsapp"], liveAtSending: [] });
    await service.queue(REPLY);
    expect(channels(repo).toSorted()).toEqual(["email:sent", "whatsapp:failed"]);
    expect(sent.map(({ channel }) => channel)).toEqual(["email"]);
  });

  it("go by email for a template with no WhatsApp version", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter } = recorder();
    const service = makeService(repo, { adapter, live: ["whatsapp"] });
    await service.queue({
      recipientType: "user",
      recipientId: CLIENT,
      channel: "whatsapp",
      eventType: "auth.new_device",
      templateKey: "auth.new_device",
      variables: {
        name: "Ananya",
        device: "Chrome on macOS",
        when: "18 December 2026",
        advice: "-",
      },
    });
    expect([...repo.rows.values()][0]?.channel).toBe("email");
  });

  it("are sent again by email, with the same values, when WhatsApp refuses them", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter, sent } = recorder("refuse");
    await chatReply(repo, adapter, true);
    expect(channels(repo)).toEqual(["whatsapp:failed", "email:sent"]);
    expect([...repo.rows.values()][0]?.data).toBeNull();
    expect(sent[0]?.content).toMatchObject({ kind: "email", subject: "AMPM replied: Menus" });
  });

  it("keep their words after the sending only while Meta can report, and sealed (D-439)", async () => {
    for (const appSecret of [undefined, "change-me-secret"]) {
      const repo = new FakeNotificationRepository();
      repo.whatsappOptedIn.add(CLIENT);
      const { adapter } = recorder();
      const reports = appSecret ? { appSecret } : {};
      await makeService(repo, { adapter, live: ["whatsapp"], ...reports }).queue(REPLY);
      const [row] = repo.rows.values();
      expect(row?.status).toBe("sent");
      if (!appSecret) expect(row?.data).toBeNull();
      else {
        expect(row?.data).toEqual({ $kept: expect.stringMatching(/^v1\./) });
        expect(JSON.stringify(row)).not.toContain(VARIABLES.name);
      }
    }
  });

  it("carry a one-time code to an address of its own, twice, and keep nothing of it (D-442)", async () => {
    const repo = new FakeNotificationRepository();
    const { adapter, sent } = recorder();
    const live = { live: ["whatsapp"], appSecret: "change-me-secret" } as const;
    await makeService(repo, { adapter, ...live }).queue(CODE);
    expect(sent[0]).toMatchObject({
      channel: "whatsapp",
      address: "+447911123456",
      content: { providerTemplateId: "ampm_sign_in_code", params: ["482913"], copyCode: "482913" },
    });
    const [row] = repo.rows.values();
    expect(row).toMatchObject({ status: "sent", data: null });
    expect(JSON.stringify(row)).not.toContain("482913");
  });

  it("carry the code though the stored copy of its template is from when it went by SMS alone", async () => {
    const repo = new FakeNotificationRepository();
    const { adapter, sent } = recorder();
    const stored = { "auth.client_otp": { sms: { text: "Your code: {{code}}" } } };
    const service = makeService(repo, { adapter, live: ["whatsapp"], templates: stored });
    await service.queue(CODE);
    await service.queue({ ...CODE, channel: "email", recipientAddress: "ira@example.com" });
    expect(sent.map(({ content }) => content)).toEqual([
      expect.objectContaining({ kind: "whatsapp", copyCode: "482913" }),
      expect.objectContaining({ kind: "email", text: expect.stringContaining("482913") }),
    ]);
  });

  it("are the only ones that keep them: an email doesn't", async () => {
    const repo = new FakeNotificationRepository();
    const { adapter } = recorder();
    await makeService(repo, { adapter, appSecret: "change-me-secret" }).queue(REPLY);
    expect([...repo.rows.values()][0]).toMatchObject({ channel: "email", data: null });
  });

  it("are sent by email once every WhatsApp attempt has failed", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    const { adapter, sent } = recorder("fail");
    await chatReply(repo, adapter, true);
    expect(channels(repo)).toEqual(["whatsapp:failed", "email:sent"]);
    expect(sent).toHaveLength(1);
  });

  it("are sent by email when the client has no mobile on record", async () => {
    const repo = new FakeNotificationRepository();
    repo.whatsappOptedIn.add(CLIENT);
    repo.recipientPhoneValue = null;
    const { adapter } = recorder();
    await chatReply(repo, adapter, true);
    expect(channels(repo)).toEqual(["whatsapp:failed", "email:sent"]);
  });
});
