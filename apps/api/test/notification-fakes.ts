import {
  CONFIG_REGISTRY,
  createMemoryLogger,
  type ExternalChannel,
  type NotificationTemplates,
} from "@ampm/core";

import type { AppLogger } from "../src/common/logger.service.js";
import { KeyRing } from "../src/identity/key-ring.js";
import { SecretBox } from "../src/identity/secret-box.js";
import { InlineJobDriver } from "../src/jobs/inline.driver.js";
import { JobQueue } from "../src/jobs/job-queue.js";
import type { JobDriver, JobsHealth } from "../src/jobs/job.types.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import type { ConfigService } from "../src/modules/admin/config/config.service.js";
import {
  ConsoleNotificationAdapter,
  type NotificationAdapter,
  type NotificationAdapters,
} from "../src/modules/admin/notification/notification.adapter.js";
import { KeptWords } from "../src/modules/admin/notification/kept-words.js";
import { NotificationFollowers } from "../src/modules/admin/notification/notification-followers.js";
import {
  NotificationRepository,
  type GuestContact,
  type NewNotification,
  type NotificationPage,
  type NotificationRow,
  type StatusPatch,
} from "../src/modules/admin/notification/notification.repository.js";
import { NotificationSender } from "../src/modules/admin/notification/notification-sender.service.js";
import { NotificationService } from "../src/modules/admin/notification/notification.service.js";

/*
 * The notification unit tests' in-memory repository and service harness, shared by the spec files in
 * src/modules/admin/notification. It lives under test/ so the production build (which excludes test/
 * and *spec.ts) never compiles it.
 */

export const TEMPLATES = CONFIG_REGISTRY["notification.templates"].default;

export class FakeNotificationRepository extends NotificationRepository {
  readonly rows = new Map<string, NotificationRow>();
  readonly disabled = new Set<string>();
  /** Users who opted in to WhatsApp (U-10). */
  readonly whatsappOptedIn = new Set<string>();
  /** Users with a phone registered for pushes (D-245). */
  readonly withPhone = new Set<string>();
  recipientEmailValue: string | null = "recipient@example.com";
  recipientNameValue: string | null = "Ira";
  recipientPhoneValue: string | null = "+919876543210";
  /** The guests on a list (D-372). */
  readonly guests = new Map<string, GuestContact>();
  /** Addresses on the suppression list (D-213), lowercased. */
  readonly suppressed = new Set<string>();
  private seq = 0;

  async create(data: NewNotification): Promise<NotificationRow> {
    this.seq += 1;
    const id = `00000000-0000-7000-8000-${String(this.seq).padStart(12, "0")}`;
    const row: NotificationRow = {
      id,
      recipientType: data.recipientType,
      recipientId: data.recipientId,
      channel: data.channel,
      templateKey: data.templateKey,
      entityType: data.entityType ?? null,
      entityId: data.entityId ?? null,
      status: "queued",
      providerRef: null,
      sentAt: null,
      deliveredAt: null,
      data: data.data ?? null,
      recipientAddress: data.recipientAddress ?? null,
      replyTo: data.replyTo ?? null,
      createdAt: new Date(),
    };
    this.rows.set(id, row);
    return row;
  }

  /** Has a message wait as long as this, as if nobody had come for it. */
  async waited(id: string, ms: number): Promise<void> {
    const row = this.rows.get(id);
    if (row) this.rows.set(id, { ...row, createdAt: new Date(Date.now() - ms) });
  }

  async leftQueued(before: Date, take: number): Promise<readonly NotificationRow[]> {
    const rows = [...this.rows.values()].filter(
      (row) => row.status === "queued" && row.createdAt < before,
    );
    return rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, take);
  }

  async findById(id: string): Promise<NotificationRow | null> {
    return this.rows.get(id) ?? null;
  }

  async updateStatus(
    id: string,
    patch: StatusPatch,
    then?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const row = this.rows.get(id);
    if (!row) return;
    await then?.({} as Prisma.TransactionClient);
    this.rows.set(id, {
      ...row,
      status: patch.status,
      providerRef: patch.providerRef ?? row.providerRef,
      sentAt: patch.sentAt ?? row.sentAt,
      deliveredAt: patch.deliveredAt ?? row.deliveredAt,
      data: patch.clearData ? ((row.data && patch.kept) ?? null) : row.data,
      recipientAddress: patch.clearData ? null : row.recipientAddress,
      replyTo: patch.clearData ? null : row.replyTo,
    });
  }

  async listForRecipient(): Promise<NotificationPage> {
    return { rows: [...this.rows.values()], nextCursor: null };
  }

  async isChannelEnabled(
    userId: string,
    eventTypes: readonly string[],
    channel: string,
  ): Promise<boolean> {
    return !eventTypes.some((type) => this.disabled.has(`${userId}|${type}|${channel}`));
  }

  async toldSince(
    userIds: readonly string[],
    templateKey: string,
    entityId: string,
    since: Date,
  ): Promise<ReadonlySet<string>> {
    const told = [...this.rows.values()].filter(
      (row) =>
        userIds.includes(row.recipientId) &&
        row.templateKey === templateKey &&
        row.entityId === entityId &&
        row.createdAt >= since,
    );
    return new Set(told.map((row) => row.recipientId));
  }

  async hasMissedWhatsapp(recipientId: string, templateKey: string, since: Date): Promise<boolean> {
    return [...this.rows.values()].some(
      (row) =>
        row.recipientId === recipientId &&
        row.templateKey === templateKey &&
        row.channel === "whatsapp" &&
        row.createdAt >= since &&
        (row.status === "sent" || row.status === "failed"),
    );
  }

  async undeliveredEmails(
    userIds: readonly string[],
    templateKey: string,
  ): Promise<ReadonlySet<string>> {
    const latest = new Map<string, NotificationRow>();
    for (const row of this.rows.values()) {
      if (row.templateKey === templateKey && row.channel === "email") {
        latest.set(row.recipientId, row);
      }
    }
    return new Set(userIds.filter((id) => latest.get(id)?.status === "failed"));
  }

  async isWhatsappOptedIn(userId: string): Promise<boolean> {
    return this.whatsappOptedIn.has(userId);
  }

  async recipientEmail(): Promise<string | null> {
    return this.recipientEmailValue;
  }

  async recipientName(): Promise<string | null> {
    return this.recipientNameValue;
  }

  async recipientPhone(): Promise<string | null> {
    return this.recipientPhoneValue;
  }

  async guestContact(guestId: string): Promise<GuestContact | null> {
    return this.guests.get(guestId) ?? null;
  }

  async isEmailSuppressed(address: string): Promise<boolean> {
    return this.suppressed.has(address.trim().toLowerCase());
  }

  async suppressedAmong(addresses: readonly string[]): Promise<ReadonlySet<string>> {
    const known = addresses.map((address) => address.trim().toLowerCase());
    return new Set(known.filter((address) => this.suppressed.has(address)));
  }

  async hasPushDevice(userId: string): Promise<boolean> {
    return this.withPhone.has(userId);
  }
}

/**
 * A queue that refuses every job, as BullMQ does while Redis is unreachable: what `queue` must survive
 * without leaving a row that nothing will ever send, dead-letter or clear.
 */
export class RefusingJobDriver implements JobDriver {
  register(): void {}

  start(): void {}

  async enqueue(): Promise<void> {
    throw new Error("the job queue is unreachable");
  }

  async enqueueIfLost(): Promise<boolean> {
    throw new Error("the job queue is unreachable");
  }

  async scheduleRepeatable(): Promise<void> {}

  async failures(): Promise<null> {
    return null;
  }

  async depth(): Promise<null> {
    return null;
  }

  async health(): Promise<JobsHealth> {
    return { isStoreUp: false, isWorkerUp: false };
  }

  async close(): Promise<void> {}
}

interface HarnessOptions {
  adapter?: NotificationAdapter;
  templates?: NotificationTemplates;
  driver?: JobDriver;
  /** The channels that reach a real provider (`NotificationAdapters.isLive`); none by default. */
  live?: readonly ExternalChannel[];
  /** Those that still do when a message is sent; the same ones by default. */
  liveAtSending?: readonly ExternalChannel[];
  followers?: NotificationFollowers;
  /** Meta's app secret: with one, a WhatsApp message keeps its words until Meta reports on it (D-439). */
  appSecret?: string;
}

export function makeService(
  repo: FakeNotificationRepository,
  options: HarnessOptions = {},
): NotificationService {
  return makeNotifications(repo, options).service;
}

/** The same with the parts behind it, for a test of one of them. */
export function makeNotifications(repo: FakeNotificationRepository, options: HarnessOptions = {}) {
  const { logger, entries } = createMemoryLogger();
  const jobs = new JobQueue(options.driver ?? new InlineJobDriver(logger));
  const config = { get: async () => options.templates ?? TEMPLATES } as unknown as ConfigService;
  const adapter = options.adapter ?? new ConsoleNotificationAdapter(logger);
  const isLive = (channel: ExternalChannel) => options.live?.includes(channel) ?? false;
  const adapters: NotificationAdapters = {
    for: () => adapter,
    isLive,
    isLiveNow: async (channel) => options.liveAtSending?.includes(channel) ?? isLive(channel),
  };
  const appLogger = logger as unknown as AppLogger;
  const sender = new NotificationSender(
    repo,
    jobs,
    config,
    appLogger,
    adapters,
    { GUEST_MESSAGES_PER_SECOND: 8 },
    options.followers ?? new NotificationFollowers(),
    new KeptWords(
      { WHATSAPP_APP_SECRET: options.appSecret },
      { sentWords: new SecretBox(KeyRing.of(Buffer.alloc(32, 7))) },
    ),
  );
  sender.onModuleInit();
  const service = new NotificationService(repo, sender, appLogger, {
    WEB_APP_URL: "https://app.example.test",
  });
  return { service, sender, jobs, logger: appLogger, entries };
}
