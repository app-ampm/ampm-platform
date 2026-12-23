import { randomBytes } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import { hashToken } from "./auth-token.service.js";

/** What a calendar link's secret begins with, by which the secret scanners and the redactor know it. */
export const CALENDAR_LINK_PREFIX = "cal_";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A link no calendar has asked for this long ends by itself. */
const ENDS_UNUSED_MS = 90 * DAY_MS;

const PURPOSE = "calendar_feed" as const;

/** A link just made; its secret is never stored, so this is the only time it is known. */
export interface NewCalendarToken {
  readonly id: string;
  readonly secret: string;
  readonly madeAt: Date;
}

export interface LiveCalendarToken {
  readonly id: string;
  readonly userId: string;
  readonly expiresAt: Date;
}

/**
 * The private link a person puts in the calendar of their own phone (TW-02, D-341): one at a time, kept in
 * `auth_tokens` as its hash alone. Unlike the tokens of sign-in it is used again and again, so it lives for as long
 * as a calendar goes on asking, and ends when the person says so or their sign-in is reset (`retireSignInTokens`).
 */
@Injectable()
export class CalendarTokens {
  constructor(private readonly prisma: PrismaService) {}

  /** Makes a link, ending the one the person had; two asked for at once wait for each other. */
  async issue(userId: string, tx: Prisma.TransactionClient): Promise<NewCalendarToken> {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    await this.end(userId, tx);
    const secret = `${CALENDAR_LINK_PREFIX}${randomBytes(32).toString("base64url")}`;
    const expiresAt = new Date(Date.now() + ENDS_UNUSED_MS);
    const { id, createdAt } = await tx.authToken.create({
      data: { userId, purpose: PURPOSE, tokenHash: hashToken(secret), expiresAt },
      select: { id: true, createdAt: true },
    });
    return { id, secret, madeAt: createdAt };
  }

  /** The person's link, when they have one. */
  live(
    userId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<{ readonly id: string; readonly createdAt: Date } | null> {
    return tx.authToken.findFirst({
      where: { userId, purpose: PURPOSE, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
    });
  }

  async end(userId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.authToken.updateMany({
      where: { userId, purpose: PURPOSE, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

  /** The live link with this secret, or null. */
  find(secret: string, now: Date): Promise<LiveCalendarToken | null> {
    return this.prisma.authToken.findFirst({
      where: {
        purpose: PURPOSE,
        tokenHash: hashToken(secret),
        usedAt: null,
        expiresAt: { gt: now },
      },
      select: { id: true, userId: true, expiresAt: true },
    });
  }

  /** Keeps a link that was just used for another ninety days; written once a day at most. */
  async keep({ id, expiresAt }: LiveCalendarToken, now: Date): Promise<void> {
    const until = new Date(now.getTime() + ENDS_UNUSED_MS);
    if (until.getTime() - expiresAt.getTime() <= DAY_MS) return;
    await this.prisma.authToken.updateMany({
      where: { id, usedAt: null },
      data: { expiresAt: until },
    });
  }
}
