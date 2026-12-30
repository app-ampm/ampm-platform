import { CODE_TEMPLATE } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import {
  FakeNotificationRepository,
  makeNotifications,
} from "../../../../test/notification-fakes.js";
import type { Env } from "../../../env.js";
import type { JobQueue } from "../../../jobs/job-queue.js";
import type { NotificationAdapter, NotificationDelivery } from "./notification.adapter.js";
import type { NewNotification } from "./notification.repository.js";
import {
  NOTIFICATION_SWEEP_CRON,
  NotificationSweep,
  notificationSweepJob,
} from "./notification-sweep.service.js";

/*
 * Messages whose row was written and whose job never came: the server stopped between the two, or Redis lost the job
 * (D-452). Each test writes the row by hand, which is what such a stop leaves behind. Synthetic people only.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const INVITE = {
  recipientType: "user",
  recipientId: "user-1",
  channel: "email",
  templateKey: "staff.invite",
  data: { name: "Pat", activationUrl: "https://app.example/activate#token=abc" },
} as const satisfies NewNotification;
const CODE = {
  recipientType: "external",
  recipientId: "user-1",
  recipientAddress: "pat@example.com",
  channel: "email",
  templateKey: CODE_TEMPLATE,
  data: { code: "123456" },
} as const satisfies NewNotification;

function build() {
  const repo = new FakeNotificationRepository();
  const sent: NotificationDelivery[] = [];
  const adapter: NotificationAdapter = {
    async send(delivery) {
      sent.push(delivery);
      return { providerRef: `ref-${sent.length}` };
    },
  };
  const { sender, jobs, logger, entries } = makeNotifications(repo, { adapter });
  const sweep = new NotificationSweep(repo, sender, jobs, logger, {} as Env);
  /** A row nobody queued a job for, and that has waited this long. */
  async function left(message: NewNotification, ms: number): Promise<string> {
    const { id } = await repo.create(message);
    await repo.waited(id, ms);
    return id;
  }
  return { repo, sweep, sent, left, entries };
}

describe("NotificationSweep", () => {
  it("sends a message that was left queued, once", async () => {
    const { repo, sweep, sent, left, entries } = build();
    const id = await left(INVITE, 3 * MINUTE);

    expect(await sweep.run()).toBe(1);
    expect(await sweep.run()).toBe(0);

    expect(sent.map(({ templateKey }) => templateKey)).toEqual(["staff.invite"]);
    expect(repo.rows.get(id)).toMatchObject({ status: "sent", providerRef: "ref-1", data: null });
    expect(entries.map(({ event }) => event)).toContain("notification.left_queued");
  });

  it("leaves one alone that was queued a moment ago: its job is on the way", async () => {
    const { repo, sweep, sent, left } = build();
    const id = await left(INVITE, MINUTE);

    expect(await sweep.run()).toBe(0);

    expect(sent).toEqual([]);
    expect(repo.rows.get(id)?.status).toBe("queued");
  });

  it("sends a one-time code while it holds, and never one that has run out", async () => {
    const { repo, sweep, sent, left } = build();
    const good = await left(CODE, 3 * MINUTE);
    const past = await left(CODE, 6 * MINUTE);

    await sweep.run();

    expect(sent).toHaveLength(1);
    expect(repo.rows.get(good)?.status).toBe("sent");
    expect(repo.rows.get(past)).toMatchObject({
      status: "failed",
      data: null,
      recipientAddress: null,
    });
  });

  it("gives up on an email a day old and keeps nothing of it, but still puts a notice in the inbox", async () => {
    const { repo, sweep, sent, left } = build();
    const email = await left(INVITE, 25 * HOUR);
    const notice = await left({ ...INVITE, channel: "in_app" }, 25 * HOUR);

    await sweep.run();

    expect(sent).toEqual([]);
    expect(repo.rows.get(email)).toMatchObject({ status: "failed", data: null });
    expect(repo.rows.get(notice)?.status).toBe("delivered");
  });

  it("looks every minute, from the worker alone", async () => {
    const scheduled = async (isWorker: boolean) => {
      const scheduleRepeatable = vi.fn(async () => undefined);
      const jobs = { register: vi.fn(), scheduleRepeatable } as unknown as JobQueue;
      const { repo } = build();
      const { sender, logger } = makeNotifications(repo);
      const env = { JOB_WORKER: isWorker } as Env;
      await new NotificationSweep(repo, sender, jobs, logger, env).onModuleInit();
      return scheduleRepeatable.mock.calls;
    };
    expect(await scheduled(true)).toEqual([[notificationSweepJob, NOTIFICATION_SWEEP_CRON, {}]]);
    expect(await scheduled(false)).toEqual([]);
  });
});
