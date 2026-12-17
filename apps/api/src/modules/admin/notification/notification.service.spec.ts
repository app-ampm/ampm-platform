import { describe, expect, it } from "vitest";

import { FakeNotificationRepository, makeService } from "../../../../test/notification-fakes.js";
import type { Principal } from "../../../policy/principal.types.js";
import type { NotificationAdapter, NotificationDelivery } from "./notification.adapter.js";

describe("NotificationService", () => {
  it("queues an in-app notification and the send job delivers it (the row is the delivery)", async () => {
    const repo = new FakeNotificationRepository();
    const service = makeService(repo);
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "in_app",
      eventType: "enquiry.updated",
      templateKey: "enquiry.updated",
    });
    expect(result.suppressed).toBe(false);
    if (result.suppressed) throw new Error("unexpected suppression");
    const row = repo.rows.get(result.notificationId);
    expect(row?.status).toBe("delivered");
    expect(row?.deliveredAt).not.toBeNull();
  });

  it("suppresses a channel the recipient has disabled, writing no row", async () => {
    const repo = new FakeNotificationRepository();
    repo.disabled.add("user-1|crm.follow_up_due|email");
    const service = makeService(repo);
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "crm.follow_up_due",
      templateKey: "crm.follow_up_due",
    });
    expect(result).toEqual({ suppressed: true });
    expect(repo.rows.size).toBe(0);
  });

  it("renders the template with the notification's variables and sends it", async () => {
    const repo = new FakeNotificationRepository();
    const sent: NotificationDelivery[] = [];
    const adapter: NotificationAdapter = {
      async send(delivery) {
        sent.push(delivery);
        return { providerRef: "provider-ref-1" };
      },
    };
    const service = makeService(repo, { adapter });
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
      variables: { name: "Pat", activationUrl: "https://app.example/activate?token=abc" },
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    const row = repo.rows.get(result.notificationId);
    expect(row?.status).toBe("sent");
    expect(row?.providerRef).toBe("provider-ref-1");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.address).toBe("recipient@example.com");
    const content = sent[0]?.content;
    if (content?.kind !== "email") throw new Error("expected rendered email content");
    expect(content.subject).toContain("AMPM");
    expect(content.text).toContain("Pat");
    expect(content.text).toContain("https://app.example/activate?token=abc");
    expect(content.html).toContain("Hi Pat");
  });

  it("fails closed without dispatching when a required variable is missing", async () => {
    const repo = new FakeNotificationRepository();
    const sent: NotificationDelivery[] = [];
    const adapter: NotificationAdapter = {
      async send(delivery) {
        sent.push(delivery);
        return { providerRef: "nope" };
      },
    };
    const service = makeService(repo, { adapter });
    // staff.invite needs {name, activationUrl}; provide neither.
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    expect(repo.rows.get(result.notificationId)?.status).toBe("failed");
    expect(sent).toHaveLength(0);
  });

  it("fails closed when no template exists for the key", async () => {
    const repo = new FakeNotificationRepository();
    const sent: NotificationDelivery[] = [];
    const service = makeService(repo, {
      templates: {},
      adapter: {
        async send(delivery) {
          sent.push(delivery);
          return { providerRef: "nope" };
        },
      },
    });
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "x",
      templateKey: "unknown.template",
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    expect(repo.rows.get(result.notificationId)?.status).toBe("failed");
    expect(sent).toHaveLength(0);
  });

  it("fails closed when only some required variables are present", async () => {
    const repo = new FakeNotificationRepository();
    const sent: NotificationDelivery[] = [];
    const service = makeService(repo, {
      adapter: {
        async send(delivery) {
          sent.push(delivery);
          return { providerRef: "nope" };
        },
      },
    });
    // staff.invite needs { name, activationUrl }; supply only name.
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
      variables: { name: "Pat" },
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    expect(repo.rows.get(result.notificationId)?.status).toBe("failed");
    expect(sent).toHaveLength(0);
  });

  it("never serialises the server-only data (the invite token) onto a notification view", async () => {
    const repo = new FakeNotificationRepository();
    // A row still carrying render variables, as a queued row does before delivery clears them.
    const id = "00000000-0000-7000-8000-0000000000d1";
    repo.rows.set(id, {
      id,
      recipientType: "user",
      recipientId: "u1",
      channel: "email",
      templateKey: "staff.invite",
      entityType: null,
      entityId: null,
      status: "sent",
      providerRef: "p",
      sentAt: new Date("2026-10-28T00:00:00.000Z"),
      deliveredAt: null,
      data: { activationUrl: "https://app.example/activate?token=SECRET" },
      recipientAddress: null,
      replyTo: null,
      createdAt: new Date("2026-10-28T00:00:00.000Z"),
    });
    const service = makeService(repo);
    const principal = { type: "staff", userId: "u1", memberships: [] } as unknown as Principal;
    const list = await service.listOwn(principal, "own", { limit: 10 });
    expect(JSON.stringify(list)).not.toContain("SECRET");
    expect(list.items.every((item) => !("data" in item))).toBe(true);
  });

  it("never emails an address on the suppression list, whatever its case (D-213)", async () => {
    const repo = new FakeNotificationRepository();
    repo.recipientEmailValue = "Bounced@Example.com";
    repo.suppressed.add("bounced@example.com");
    const sent: NotificationDelivery[] = [];
    const service = makeService(repo, {
      adapter: {
        async send(delivery) {
          sent.push(delivery);
          return { providerRef: "nope" };
        },
      },
    });
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
      variables: { name: "Pat", activationUrl: "https://app.example/activate?token=abc" },
    });
    if (result.suppressed) throw new Error("unexpected preference suppression");
    expect(repo.rows.get(result.notificationId)?.status).toBe("failed");
    expect(sent).toHaveLength(0);
  });

  it("fails closed when the email recipient has no resolvable address", async () => {
    const repo = new FakeNotificationRepository();
    repo.recipientEmailValue = null;
    const sent: NotificationDelivery[] = [];
    const service = makeService(repo, {
      adapter: {
        async send(delivery) {
          sent.push(delivery);
          return { providerRef: "nope" };
        },
      },
    });
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
      variables: { name: "Pat", activationUrl: "https://app.example/activate?token=abc" },
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    expect(repo.rows.get(result.notificationId)?.status).toBe("failed");
    expect(sent).toHaveLength(0);
  });

  it("retries a throwing send per the job policy, then dead-letters and fails the row (B2)", async () => {
    const repo = new FakeNotificationRepository();
    let attempts = 0;
    const service = makeService(repo, {
      adapter: {
        async send() {
          attempts += 1;
          throw new Error("smtp boom");
        },
      },
    });
    const result = await service.queue({
      recipientType: "user",
      recipientId: "user-1",
      channel: "email",
      eventType: "staff.invited",
      templateKey: "staff.invite",
      variables: { name: "Pat", activationUrl: "https://app.example/activate?token=abc" },
    });
    if (result.suppressed) throw new Error("unexpected suppression");
    // The send job's default policy is three attempts (defineJob): a transient failure is retried,
    // not terminal on the first throw. Only once every attempt fails does the row become `failed`.
    expect(attempts).toBe(3);
    const row = repo.rows.get(result.notificationId);
    expect(row?.status).toBe("failed");
    expect(row?.data).toBeNull();
  });
});
