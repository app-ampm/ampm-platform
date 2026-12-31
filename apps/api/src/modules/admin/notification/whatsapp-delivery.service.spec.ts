import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { FakeNotificationRepository } from "../../../../test/notification-fakes.js";
import type { AppLogger } from "../../../common/logger.service.js";
import type { WebhookEventsRepository } from "../../../common/webhooks/webhook-events.repository.js";
import { KeyRing } from "../../../identity/key-ring.js";
import { SecretBox } from "../../../identity/secret-box.js";
import { InlineJobDriver } from "../../../jobs/inline.driver.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { KeptWords } from "./kept-words.js";
import type { NotificationSender } from "./notification-sender.service.js";
import type { NewNotification, NotificationRow } from "./notification.repository.js";
import type { WhatsappDeliveryRepository } from "./whatsapp-delivery.repository.js";
import { WhatsappDeliveryService } from "./whatsapp-delivery.service.js";
import type { WhatsappReport } from "./whatsapp-events.js";

const NOW = new Date("2026-12-27T10:00:00.000Z");
const EVENT = "0192f3a0-7d3e-7b1a-9c2f-0000000000e1";
const REF = `whatsapp:${"a".repeat(64)}`;
const VARIABLES = { name: "Ananya" };

const report = (over: Partial<WhatsappReport> = {}): WhatsappReport => ({
  ...{ ref: REF, status: "failed", at: NOW.toISOString(), code: 131026 },
  ...over,
});

const keptWords = () =>
  new KeptWords(
    { WHATSAPP_APP_SECRET: "change-me" },
    { sentWords: new SecretBox(KeyRing.of(Buffer.alloc(32, 7))) },
  );

/** A message to a client at `sent`, with its words sealed, as the sending leaves it. */
async function sentMessage(over: Partial<NotificationRow> = {}): Promise<NotificationRow> {
  const queued = await new FakeNotificationRepository().create({
    ...{ recipientType: "user", recipientId: "client-1", channel: "whatsapp" },
    ...{ templateKey: "client_account.reinstated", data: VARIABLES, replyTo: "team@example.com" },
  });
  const sent = { status: "sent", providerRef: REF, sentAt: NOW, replyTo: null } as const;
  return { ...queued, ...sent, data: keptWords().keep(queued), ...over };
}

/** The service over one stored report and one message, or none; `unsent` is an email an earlier try left behind. */
function serviceOver(
  payload: unknown,
  row: NotificationRow | null,
  unsent: NotificationRow | null = null,
) {
  const { logger, entries } = createMemoryLogger();
  const failed = vi.fn(
    async (_row: NotificationRow, instead: NewNotification | null, _now: Date) => ({
      hasMoved: row?.status === "sent",
      email: instead && { ...row, ...instead, id: "email-1" },
    }),
  );
  const events = {
    payloadOf: vi.fn(async () => payload),
    markProcessed: vi.fn(async () => undefined),
    markIgnored: vi.fn(async () => undefined),
    markFailed: vi.fn(async () => undefined),
  };
  const delivery = {
    find: vi.fn(async () => row),
    arrived: vi.fn(async () => true),
    unsentEmail: vi.fn(async () => unsent),
    failed,
  };
  const enqueue = vi.fn(async () => undefined);
  const service = new WhatsappDeliveryService(
    events as unknown as WebhookEventsRepository,
    delivery as unknown as WhatsappDeliveryRepository,
    new FakeNotificationRepository(),
    { enqueue } as unknown as NotificationSender,
    keptWords(),
    new JobQueue(new InlineJobDriver(logger)),
    logger as unknown as AppLogger,
    { JOB_WORKER: false },
  );
  return { service, events, delivery, enqueue, entries };
}

describe("applying Meta's reports (D-439)", () => {
  it("sends the same notice by email, with the words that were kept", async () => {
    const { service, events, delivery, enqueue } = serviceOver(report(), await sentMessage());
    await service.apply(EVENT, NOW);
    expect(delivery.failed.mock.calls[0]?.[1]).toMatchObject({
      channel: "email",
      templateKey: "client_account.reinstated",
      recipientId: "client-1",
      data: VARIABLES,
      replyTo: "team@example.com",
    });
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(events.markProcessed).toHaveBeenCalledWith(EVENT);
  });

  it("tries again a report that came before its message was written down", async () => {
    const { service, events } = serviceOver(report(), null);
    await expect(service.apply(EVENT, NOW)).rejects.toThrow(/before its message/);
    expect(events.markProcessed).not.toHaveBeenCalled();
    expect(events.markIgnored).not.toHaveBeenCalled();
  });

  it("leaves alone a message AMPM did not send", async () => {
    const { service, events } = serviceOver(report(), null);
    await service.apply(EVENT, new Date(NOW.getTime() + 11_000));
    expect(events.markIgnored).toHaveBeenCalledWith(EVENT);
  });

  it("only fails a message whose words are gone, or can't be opened", async () => {
    for (const data of [null, { $kept: "v1.broken" }]) {
      const { service, delivery, enqueue } = serviceOver(report(), await sentMessage({ data }));
      await service.apply(EVENT, NOW);
      expect(delivery.failed.mock.calls[0]?.[1]).toBeNull();
      expect(enqueue).not.toHaveBeenCalled();
    }
  });

  it("only fails a message sent more than a day ago: what it says may no longer hold", async () => {
    const hours = (count: number) => new Date(NOW.getTime() - count * 60 * 60 * 1000);
    for (const [sentAt, emails] of [
      [hours(23), 1],
      [hours(25), 0],
    ] as const) {
      const { service, enqueue } = serviceOver(report(), await sentMessage({ sentAt }));
      await service.apply(EVENT, NOW);
      expect(enqueue).toHaveBeenCalledTimes(emails);
    }
  });

  it("queues the email that an earlier try wrote down before it was stopped", async () => {
    const failed = await sentMessage({ status: "failed", data: null });
    const email = { ...failed, id: "email-1", channel: "email", status: "queued" } as const;
    const { service, events, enqueue } = serviceOver(report(), failed, email);
    await service.apply(EVENT, NOW);
    expect(enqueue.mock.calls).toEqual([[email]]);
    expect(events.markProcessed).toHaveBeenCalledWith(EVENT);
  });

  it("sends nothing for a message that arrived before the failure came", async () => {
    const row = await sentMessage({ status: "delivered" });
    const { service, delivery, enqueue } = serviceOver(report(), row);
    await service.apply(EVENT, NOW);
    expect(delivery.failed.mock.calls[0]?.[1]).toBeNull();
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("takes `read` for delivered", async () => {
    const { service, delivery } = serviceOver(report({ status: "read" }), await sentMessage());
    await service.apply(EVENT, NOW);
    expect(delivery.arrived).toHaveBeenCalledWith(expect.anything(), NOW);
  });

  it("records a stored event that is no report as failed", async () => {
    const { service, events } = serviceOver({ hello: 1 }, null);
    await service.apply(EVENT, NOW);
    expect(events.markFailed).toHaveBeenCalledWith(EVENT, expect.any(String));
  });

  it("logs Meta's code and the template, and nothing of the person or the message", async () => {
    const { service, entries } = serviceOver(report(), await sentMessage());
    await service.apply(EVENT, NOW);
    const logged = JSON.stringify(entries);
    expect(logged).toContain("131026");
    for (const personal of ["Ananya", "client-1", REF]) expect(logged).not.toContain(personal);
  });
});
