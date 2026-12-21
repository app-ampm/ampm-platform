import type { ExternalChannel, NotificationTemplates } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { FakeNotificationRepository, makeService } from "../../../../test/notification-fakes.js";
import {
  DeliveryRefusedError,
  type NotificationAdapter,
  type NotificationDelivery,
} from "./notification.adapter.js";
import type { QueueNotification } from "./notification-queue.js";

const CLIENT = "client-1";
const UPDATE: QueueNotification = {
  recipientType: "user",
  recipientId: CLIENT,
  channel: "in_app",
  eventType: "enquiry.status_changed",
  templateKey: "enquiry.status_changed",
  entityType: "hotel_enquiry",
  entityId: "enquiry-1",
};

interface Setup {
  readonly live?: readonly ExternalChannel[];
  readonly phone?: boolean;
  readonly templates?: NotificationTemplates;
  readonly refuse?: boolean;
}

function setup({ live = ["push"], phone = true, templates, refuse = false }: Setup = {}) {
  const repo = new FakeNotificationRepository();
  // No email address, so only the push goes beside a client's notice (client-notice-email.spec.ts).
  repo.recipientEmailValue = null;
  if (phone) repo.withPhone.add(CLIENT);
  const sent: NotificationDelivery[] = [];
  const adapter: NotificationAdapter = {
    async send(delivery) {
      if (refuse) throw new DeliveryRefusedError("no_device");
      sent.push(delivery);
      return { providerRef: "ticket-1" };
    },
  };
  const service = makeService(repo, { adapter, live, ...(templates ? { templates } : {}) });
  const rows = () => [...repo.rows.values()].map((row) => `${row.channel}:${row.status}`);
  return { repo, service, sent, rows };
}

describe("push notices (D-245)", () => {
  it("goes to the phone beside the in-app notice, saying what to open", async () => {
    const { service, sent, rows } = setup();
    const result = await service.queue(UPDATE);
    expect(result.suppressed).toBe(false);
    expect(rows()).toEqual(["in_app:delivered", "push:sent"]);
    expect(sent[0]).toMatchObject({
      channel: "push",
      address: null,
      content: { kind: "push", title: "Your hotel request has an update" },
      notice: { entityType: "hotel_enquiry", entityId: "enquiry-1" },
    });
  });

  it("is not queued while push is not live, for someone with no phone, or without a wording", async () => {
    const off = setup({ live: [] });
    await off.service.queue(UPDATE);
    expect(off.rows()).toEqual(["in_app:delivered"]);

    const noPhone = setup({ phone: false });
    await noPhone.service.queue(UPDATE);
    expect(noPhone.rows()).toEqual(["in_app:delivered"]);

    const report = setup();
    await report.service.queue({
      ...UPDATE,
      eventType: "hotels.rates_stale",
      templateKey: "hotels.rates_stale",
    });
    expect(report.rows()).toEqual(["in_app:delivered"]);
  });

  it("goes once for a notice that is also emailed", async () => {
    const { repo, service, rows } = setup();
    repo.recipientEmailValue = "sales@example.com";
    const contact = { ...UPDATE, eventType: "crm.demo_contact", templateKey: "crm.demo_contact" };
    const variables = { leadName: "Ananya", ask: "to talk", link: "https://app.example.test" };
    await service.queue({ ...contact, variables });
    await service.queue({ ...contact, channel: "email", variables });
    expect(rows()).toEqual(["in_app:delivered", "push:sent", "email:sent"]);
  });

  it("follows the person's push switch alone, a mandatory topic's too", async () => {
    const { repo, service, rows } = setup();
    repo.disabled.add(`${CLIENT}|subscription.expired|push`);
    await service.queue({
      ...UPDATE,
      eventType: "subscription.expired",
      templateKey: "subscription.expired",
    });
    expect(rows()).toEqual(["in_app:delivered"]);

    repo.disabled.add(`${CLIENT}|enquiry.status_changed|in_app`);
    await service.queue(UPDATE);
    expect(rows()).toEqual(["in_app:delivered", "push:sent"]);
  });

  it("keeps its wording when the stored templates were saved before push", async () => {
    const stored = {
      "chat.message": { email: { subject: "AMPM replied", html: "<p>x</p>", text: "x" } },
    };
    const { service, sent } = setup({ templates: stored });
    await service.queue({
      ...UPDATE,
      channel: "push",
      eventType: "chat.message",
      templateKey: "chat.message",
    });
    expect(sent[0]?.content).toMatchObject({ kind: "push", title: "AMPM replied to you" });
  });

  it("ends as failed, with no email, when no phone is left to take it", async () => {
    const { service, rows } = setup({ refuse: true });
    await service.queue(UPDATE);
    expect(rows()).toEqual(["in_app:delivered", "push:failed"]);
  });

  it("never fails the in-app notice it goes with", async () => {
    const { repo, service, rows } = setup();
    repo.hasPushDevice = async () => {
      throw new Error("database away");
    };
    expect((await service.queue(UPDATE)).suppressed).toBe(false);
    expect(rows()).toEqual(["in_app:delivered"]);
  });
});
