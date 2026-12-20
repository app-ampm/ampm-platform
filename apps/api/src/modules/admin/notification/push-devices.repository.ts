import { Injectable } from "@nestjs/common";
import type { PushPlatform } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { PushDevice, PushDeviceStore, SentPush } from "./push.adapter.js";

/** The most phones one person's push goes to: the latest registered, well past what anyone carries. */
const MAX_DEVICES = 20;

/** A phone to register: the person's, on the session they are signed in with. */
export interface NewPushDevice {
  readonly userId: string;
  readonly sessionId: string;
  readonly token: string;
  readonly platform: PushPlatform;
}

/** The phones registered for pushes and the pushes awaiting a receipt (D-245). Queries only. */
@Injectable()
export class PushDevicesRepository implements PushDeviceStore {
  constructor(private readonly prisma: PrismaService) {}

  /** The session behind the access token a request came with, or null if it has no row. */
  async sessionId(tokenId: string): Promise<string | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenId },
      select: { id: true },
    });
    return session?.id ?? null;
  }

  async isRegistered(userId: string, sessionId: string): Promise<boolean> {
    return (await this.prisma.pushToken.count({ where: { userId, sessionId } })) > 0;
  }

  /**
   * Registers a phone on a session, taking it over from whoever used it before. A session is one phone,
   * so a token it registered earlier (Expo can issue a new one) goes.
   */
  async register(device: NewPushDevice, now: Date): Promise<void> {
    const { token, ...owner } = device;
    const held = { ...owner, registeredAt: now };
    await this.prisma.$transaction([
      this.prisma.pushToken.deleteMany({
        where: { sessionId: device.sessionId, token: { not: token } },
      }),
      this.prisma.pushToken.upsert({
        where: { token },
        create: { token, ...held },
        update: held,
      }),
    ]);
  }

  async remove(userId: string, sessionId: string): Promise<void> {
    await this.prisma.pushToken.deleteMany({ where: { userId, sessionId } });
  }

  async devicesOf(userId: string): Promise<readonly PushDevice[]> {
    return this.prisma.pushToken.findMany({
      where: { userId, user: { deletedAt: null, status: "active" } },
      orderBy: { registeredAt: "desc" },
      take: MAX_DEVICES,
      select: { id: true, token: true },
    });
  }

  async forget(deviceIds: readonly string[]): Promise<void> {
    if (deviceIds.length === 0) return;
    await this.prisma.pushToken.deleteMany({ where: { id: { in: [...deviceIds] } } });
  }

  async awaitReceipts(sent: readonly SentPush[]): Promise<void> {
    if (sent.length === 0) return;
    await this.prisma.pushTicket.createMany({
      data: sent.map(({ deviceId, ticketId }) => ({ pushTokenId: deviceId, ticketRef: ticketId })),
      skipDuplicates: true,
    });
  }

  /** The pushes sent before `sentBefore` whose receipt is still to be read, oldest first. */
  async awaiting(sentBefore: Date, limit: number): Promise<readonly SentPush[]> {
    const rows = await this.prisma.pushTicket.findMany({
      where: { sentAt: { lte: sentBefore } },
      orderBy: { sentAt: "asc" },
      take: limit,
      select: { ticketRef: true, pushTokenId: true },
    });
    return rows.map((row) => ({ ticketId: row.ticketRef, deviceId: row.pushTokenId }));
  }

  async settle(ticketIds: readonly string[]): Promise<void> {
    if (ticketIds.length === 0) return;
    await this.prisma.pushTicket.deleteMany({ where: { ticketRef: { in: [...ticketIds] } } });
  }

  /** Drops the pushes whose receipt Expo no longer keeps. */
  async expire(sentBefore: Date): Promise<void> {
    await this.prisma.pushTicket.deleteMany({ where: { sentAt: { lt: sentBefore } } });
  }
}
