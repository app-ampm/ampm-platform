import { Injectable } from "@nestjs/common";
import type { NotificationChannel, NotificationStatus, RecipientType } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { RecordScope } from "../../../db/scoping.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { normaliseAddress } from "./resend-events.js";

export interface NotificationRow {
  readonly id: string;
  readonly recipientType: RecipientType;
  readonly recipientId: string;
  readonly channel: NotificationChannel;
  readonly templateKey: string;
  readonly entityType: string | null;
  readonly entityId: string | null;
  readonly status: NotificationStatus;
  readonly providerRef: string | null;
  readonly sentAt: Date | null;
  readonly deliveredAt: Date | null;
  /** Server-only render variables; opaque here, parsed where it is rendered. Never in a view (5.2). */
  readonly data: unknown;
  /** An external recipient's address (D-188 §5, RESTRICTED-CONTACT); null once the row leaves `queued`. */
  readonly recipientAddress: string | null;
  /** The email's Reply-To; null once the row leaves `queued`. Never in a view. */
  readonly replyTo: string | null;
  readonly createdAt: Date;
}

export interface NewNotification {
  readonly recipientType: RecipientType;
  readonly recipientId: string;
  readonly channel: NotificationChannel;
  readonly templateKey: string;
  readonly entityType?: string | null;
  readonly entityId?: string | null;
  readonly data?: Readonly<Record<string, string>> | null;
  /** Set for, and only for, an `external` recipient (D-188 §5). */
  readonly recipientAddress?: string | null;
  readonly replyTo?: string | null;
}

export interface StatusPatch {
  readonly status: NotificationStatus;
  readonly providerRef?: string;
  readonly sentAt?: Date;
  readonly deliveredAt?: Date;
  /**
   * Clears the server-only render variables, an external recipient's address and the Reply-To; set when
   * the row leaves `queued` (5.2, D-044, D-188 §5).
   */
  readonly clearData?: boolean;
  /**
   * With `clearData`, what stands in the variables' place: a WhatsApp message's words, sealed (`KeptWords`, D-439). Where the
   * variables are gone by then, as when the guest was erased meanwhile (D-394), nothing does.
   */
  readonly kept?: Readonly<Record<string, string>>;
}

/** How to reach a guest (D-372): the one a household's messages are written to. */
export interface GuestContact {
  readonly email: string | null;
  /** The number for WhatsApp, or the phone's when they gave no other. */
  readonly phone: string | null;
  /** The household said yes to messages on WhatsApp (U-10). */
  readonly isWhatsappOptedIn: boolean;
}

export interface NotificationPage {
  readonly rows: readonly NotificationRow[];
  readonly nextCursor: string | null;
}

export abstract class NotificationRepository {
  abstract create(data: NewNotification, tx?: Prisma.TransactionClient): Promise<NotificationRow>;
  abstract findById(id: string): Promise<NotificationRow | null>;
  /** Those still waiting to be sent that were written before `before`, the oldest first (D-452). */
  abstract leftQueued(
    before: Date,
    take: number,
  ): Promise<readonly Pick<NotificationRow, "id" | "recipientType">[]>;
  /** Moves a row; `then` runs in the same transaction, for whoever keeps a record of their own. */
  abstract updateStatus(
    id: string,
    patch: StatusPatch,
    then?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void>;
  /** The caller's own notifications; `scope.ownerId` (own) maps to `recipient_id`, absent for SA (all). */
  abstract listForRecipient(
    scope: RecordScope,
    limit: number,
    cursor?: string,
  ): Promise<NotificationPage>;
  /** A user's channel preference for a topic's event types: on, unless one of them was turned off. */
  abstract isChannelEnabled(
    userId: string,
    eventTypes: readonly string[],
    channel: string,
  ): Promise<boolean>;
  /** Which of these users were sent this notice about this record since `since`, on any channel. */
  abstract toldSince(
    userIds: readonly string[],
    templateKey: string,
    entityId: string,
    since: Date,
  ): Promise<ReadonlySet<string>>;
  /** Which of these users' latest email of this template could not be delivered (D-277). */
  /** Whether a WhatsApp message of this template went to them since `since` and was never reported as arrived. */
  abstract hasMissedWhatsapp(
    recipientId: string,
    templateKey: string,
    since: Date,
  ): Promise<boolean>;
  abstract undeliveredEmails(
    userIds: readonly string[],
    templateKey: string,
  ): Promise<ReadonlySet<string>>;
  /** Whether the user has opted in to WhatsApp (U-10, D-211). */
  abstract isWhatsappOptedIn(userId: string): Promise<boolean>;
  /** The recipient user's email, for the email channel's delivery address; null if there is none. */
  abstract recipientEmail(userId: string): Promise<string | null>;
  /** The recipient user's name, for an email's greeting; null if the user is gone. */
  abstract recipientName(userId: string): Promise<string | null>;
  /** The recipient user's mobile (E.164), for the SMS channel's delivery address; null if none. */
  abstract recipientPhone(userId: string): Promise<string | null>;
  /** How to reach a guest as their household's row stands now; null once they are off the list. */
  abstract guestContact(guestId: string): Promise<GuestContact | null>;
  /** Whether a bounce or complaint put the address on the suppression list (D-213). */
  abstract isEmailSuppressed(address: string): Promise<boolean>;
  /** Those of these addresses that are on that list, in small letters. */
  abstract suppressedAmong(addresses: readonly string[]): Promise<ReadonlySet<string>>;
  /** Whether the user turned pushes on on any phone (D-245). */
  abstract hasPushDevice(userId: string): Promise<boolean>;
}

@Injectable()
export class PrismaNotificationRepository extends NotificationRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create(
    data: NewNotification,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<NotificationRow> {
    const row = await tx.notification.create({
      data: {
        recipientType: data.recipientType,
        recipientId: data.recipientId,
        channel: data.channel,
        templateKey: data.templateKey,
        entityType: data.entityType ?? null,
        entityId: data.entityId ?? null,
        status: "queued",
        ...(data.data ? { data: data.data } : {}),
        recipientAddress: data.recipientAddress ?? null,
        replyTo: data.replyTo ?? null,
      },
    });
    return row;
  }

  async findById(id: string): Promise<NotificationRow | null> {
    // notifications is partitioned (composite PK id + created_at), so id alone is not a findUnique key.
    return this.prisma.notification.findFirst({ where: { id } });
  }

  /** Every minute, over the index of the waiting rows alone (`notifications_waiting`). */
  leftQueued(before: Date, take: number) {
    return this.prisma.notification.findMany({
      where: { status: "queued", createdAt: { lt: before } },
      orderBy: { createdAt: "asc" },
      take,
      select: { id: true, recipientType: true },
    });
  }

  async updateStatus(
    id: string,
    patch: StatusPatch,
    then?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const data = {
      status: patch.status,
      ...(patch.providerRef !== undefined ? { providerRef: patch.providerRef } : {}),
      ...(patch.sentAt !== undefined ? { sentAt: patch.sentAt } : {}),
      ...(patch.deliveredAt !== undefined ? { deliveredAt: patch.deliveredAt } : {}),
      ...(patch.clearData
        ? { ...(patch.kept ? {} : { data: Prisma.DbNull }), recipientAddress: null, replyTo: null }
        : {}),
    };
    const { kept } = patch;
    if (!then && !kept) {
      await this.prisma.notification.updateMany({ where: { id }, data });
      return;
    }
    await this.prisma.$transaction(async (tx) => {
      const hasWords = { id, data: { not: Prisma.DbNull } };
      if (kept) await tx.notification.updateMany({ where: hasWords, data: { data: kept } });
      await tx.notification.updateMany({ where: { id }, data });
      await then?.(tx);
    });
  }

  async listForRecipient(
    scope: RecordScope,
    limit: number,
    cursor?: string,
  ): Promise<NotificationPage> {
    // Notifications are recipient-owned, not project-owned: only the own-scope `ownerId` applies
    // (mapped to recipient_id); there is no project, demo or soft-delete column to scope by. SA holds
    // scope "all" (no ownerId) and reads the whole user log (permission-matrix §5.1 "Notifications log").
    // Keyset pagination on the time-ordered uuid v7 id: notifications is partitioned (composite PK
    // id + created_at), so id alone is not a Prisma `cursor`; an id range uses the PK's leading column.
    // Security messages (a sign-in code's SMS, a password-reset email; template keys `auth.*`) are not
    // part of anyone's feed (D-147), and neither is mail to an external recipient (D-188 §5): only rows
    // addressed to a user are listed, the Super Admin's whole log included.
    const where = {
      recipientType: "user" as const,
      NOT: { templateKey: { startsWith: "auth." } },
      ...(scope.ownerId !== undefined ? { recipientId: scope.ownerId } : {}),
      ...(cursor ? { id: { lt: cursor } } : {}),
    };
    const rows = await this.prisma.notification.findMany({
      where,
      orderBy: { id: "desc" },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    return { rows: page, nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null };
  }

  async isChannelEnabled(
    userId: string,
    eventTypes: readonly string[],
    channel: string,
  ): Promise<boolean> {
    const turnedOff = await this.prisma.notificationPreference.findFirst({
      where: { userId, eventType: { in: [...eventTypes] }, channel, enabled: false },
      select: { id: true },
    });
    return turnedOff === null;
  }

  async toldSince(
    userIds: readonly string[],
    templateKey: string,
    entityId: string,
    since: Date,
  ): Promise<ReadonlySet<string>> {
    const rows = await this.prisma.notification.findMany({
      where: {
        recipientType: "user",
        recipientId: { in: [...userIds] },
        templateKey,
        entityId,
        createdAt: { gte: since },
      },
      select: { recipientId: true },
      distinct: ["recipientId"],
    });
    return new Set(rows.map((row) => row.recipientId));
  }

  async hasMissedWhatsapp(recipientId: string, templateKey: string, since: Date): Promise<boolean> {
    const missed = await this.prisma.notification.count({
      where: {
        ...{ recipientId, templateKey, channel: "whatsapp", createdAt: { gte: since } },
        status: { in: ["sent", "failed"] },
      },
    });
    return missed > 0;
  }

  async undeliveredEmails(
    userIds: readonly string[],
    templateKey: string,
  ): Promise<ReadonlySet<string>> {
    const latest = await this.prisma.notification.findMany({
      where: {
        recipientType: "user",
        recipientId: { in: [...userIds] },
        channel: "email",
        templateKey,
      },
      orderBy: { id: "desc" },
      distinct: ["recipientId"],
      select: { recipientId: true, status: true },
    });
    return new Set(latest.filter((row) => row.status === "failed").map((row) => row.recipientId));
  }

  async isWhatsappOptedIn(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { whatsappOptInAt: true },
    });
    return user?.whatsappOptInAt != null;
  }

  async recipientEmail(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { email: true },
    });
    return user ? user.email : null;
  }

  async recipientName(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { name: true },
    });
    return user?.name ?? null;
  }

  async recipientPhone(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { phone: true },
    });
    return user?.phone ?? null;
  }

  async guestContact(guestId: string): Promise<GuestContact | null> {
    const guest = await this.prisma.guest.findFirst({
      where: { id: guestId, deletedAt: null },
      select: {
        email: true,
        phone: true,
        whatsappNumber: true,
        household: { select: { whatsappOptInAt: true } },
      },
    });
    return (
      guest && {
        email: guest.email,
        phone: guest.whatsappNumber ?? guest.phone,
        isWhatsappOptedIn: guest.household.whatsappOptInAt !== null,
      }
    );
  }

  async isEmailSuppressed(address: string): Promise<boolean> {
    const row = await this.prisma.emailSuppression.findUnique({
      where: { address: normaliseAddress(address) },
      select: { id: true },
    });
    return row !== null;
  }

  async suppressedAmong(addresses: readonly string[]): Promise<ReadonlySet<string>> {
    if (addresses.length === 0) return new Set();
    const rows = await this.prisma.emailSuppression.findMany({
      where: { address: { in: [...new Set(addresses.map(normaliseAddress))] } },
      select: { address: true },
    });
    return new Set(rows.map(({ address }) => address));
  }

  async hasPushDevice(userId: string): Promise<boolean> {
    return (await this.prisma.pushToken.count({ where: { userId }, take: 1 })) > 0;
  }
}
