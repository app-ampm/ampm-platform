import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../db/prisma.service.js";

/** One stored choice: a channel of an event type turned on or off. No row means on. */
export interface PreferenceRow {
  readonly eventType: string;
  readonly channel: string;
  readonly enabled: boolean;
}

/** A user's WhatsApp opt-in (U-10, D-211) and whether there is a mobile to send to. */
export interface OptInRow {
  readonly optedInAt: Date | null;
  readonly consentVersion: string | null;
  readonly phone: string | null;
}

/**
 * A user's own notification preferences (W2 slice 2c, D-211): their stored choices per event type and
 * channel (`notification_preferences`), and the WhatsApp opt-in on their user row. Every query is keyed
 * on the caller's own user id.
 */
@Injectable()
export class NotificationPreferencesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async choices(userId: string, eventTypes: readonly string[]): Promise<PreferenceRow[]> {
    return this.prisma.notificationPreference.findMany({
      where: { userId, eventType: { in: [...eventTypes] } },
      select: { eventType: true, channel: true, enabled: true },
    });
  }

  /** Sets one channel of every event type of a topic, together. */
  async choose(
    userId: string,
    eventTypes: readonly string[],
    channel: string,
    enabled: boolean,
  ): Promise<void> {
    await this.prisma.$transaction(
      eventTypes.map((eventType) =>
        this.prisma.notificationPreference.upsert({
          where: { userId_eventType_channel: { userId, eventType, channel } },
          create: { userId, eventType, channel, enabled },
          update: { enabled },
        }),
      ),
    );
  }

  async optIn(userId: string): Promise<OptInRow | null> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { whatsappOptInAt: true, whatsappConsentVersion: true, phone: true },
    });
    if (!user) return null;
    return {
      optedInAt: user.whatsappOptInAt,
      consentVersion: user.whatsappConsentVersion,
      phone: user.phone,
    };
  }

  /**
   * Records an opt-in (a time and the notice's version) or an opt-out (both null), with `record`
   * writing its audit event in the same transaction.
   */
  async setOptIn(
    userId: string,
    change: { readonly optedInAt: Date | null; readonly consentVersion: string | null },
    record: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { whatsappOptInAt: change.optedInAt, whatsappConsentVersion: change.consentVersion },
      });
      await record(tx);
    });
  }
}
