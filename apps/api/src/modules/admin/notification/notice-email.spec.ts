import { describe, expect, it } from "vitest";

import {
  FakeNotificationRepository,
  makeService,
  TEMPLATES,
} from "../../../../test/notification-fakes.js";
import type { NotificationAdapter, NotificationDelivery } from "./notification.adapter.js";
import type { QueueNotification } from "./notification-queue.js";

const CLIENT = "client-1";
const SHARED: QueueNotification = {
  recipientType: "user",
  recipientId: CLIENT,
  channel: "in_app",
  eventType: "proposal.shared",
  templateKey: "proposal.shared",
  entityType: "hotel_proposal",
  entityId: "proposal-1",
};

function setup(templates = TEMPLATES) {
  const repo = new FakeNotificationRepository();
  const sent: NotificationDelivery[] = [];
  const adapter: NotificationAdapter = {
    async send(delivery) {
      sent.push(delivery);
      return { providerRef: "mail-1" };
    },
  };
  const service = makeService(repo, { adapter, templates });
  const rows = () => [...repo.rows.values()].map((row) => `${row.channel}:${row.status}`);
  return { repo, service, sent, rows };
}

describe("the email beside a notice (D-250, D-253)", () => {
  it("goes beside the in-app notice, by name and with a link to its subject", async () => {
    const { service, sent, rows } = setup();
    await service.queue(SHARED);
    expect(rows()).toEqual(["in_app:delivered", "email:sent"]);
    expect(sent[0]).toMatchObject({
      channel: "email",
      address: "recipient@example.com",
      content: {
        subject: "Your hotel proposal is ready",
        text: expect.stringContaining("https://app.example.test/portal/proposals/proposal-1"),
      },
    });
    expect(sent[0]?.content).toMatchObject({ text: expect.stringContaining("Hi Ira,") });
  });

  it("AC-29.7: goes alone to somebody who wants their notices by email only", async () => {
    const { repo, service, rows } = setup();
    repo.disabled.add(`${CLIENT}|proposal.shared|in_app`);
    await service.queue(SHARED);
    expect(rows()).toEqual(["email:sent"]);
  });

  it("follows the person's email switch, except for their plan", async () => {
    const { repo, service, rows } = setup();
    repo.disabled.add(`${CLIENT}|proposal.shared|email`);
    repo.disabled.add(`${CLIENT}|subscription.activated|email`);
    await service.queue(SHARED);
    expect(rows()).toEqual(["in_app:delivered"]);
    const paid = { eventType: "subscription.activated", templateKey: "subscription.activated" };
    await service.queue({ ...SHARED, ...paid, entityType: "user", entityId: CLIENT });
    expect(rows()).toEqual(["in_app:delivered", "in_app:delivered", "email:sent"]);
  });

  it("goes to the team too, with a link to the enquiry, until they turn it off", async () => {
    const { repo, service, sent, rows } = setup();
    const submitted = {
      ...SHARED,
      eventType: "enquiry.submitted",
      templateKey: "enquiry.submitted",
    };
    await service.queue({ ...submitted, entityId: "enquiry-1" });
    expect(sent[0]).toMatchObject({
      content: {
        subject: "New hotel enquiry",
        text: expect.stringContaining("https://app.example.test/enquiries/enquiry-1"),
      },
    });
    repo.disabled.add(`${CLIENT}|enquiry.submitted|email`);
    await service.queue(submitted);
    expect(rows()).toEqual(["in_app:delivered", "email:sent", "in_app:delivered"]);
  });

  it("is not queued for a notice whose sender emails for itself, or someone with no email", async () => {
    const { repo, service, rows } = setup();
    await service.queue({
      ...SHARED,
      eventType: "crm.demo_contact",
      templateKey: "crm.demo_contact",
    });
    repo.recipientEmailValue = null;
    await service.queue(SHARED);
    expect(rows()).toEqual(["in_app:delivered", "in_app:delivered"]);
  });

  it("goes with templates saved before the notice had an email", async () => {
    const stored = { ...TEMPLATES, "proposal.shared": { push: { title: "Ready", body: "Open" } } };
    const { service, rows } = setup(stored);
    await service.queue(SHARED);
    expect(rows()).toEqual(["in_app:delivered", "email:sent"]);
  });
});
