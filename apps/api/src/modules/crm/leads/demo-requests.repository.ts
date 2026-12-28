import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { ONE_TIME_CODE_TTL_MS } from "../../../identity/one-time-code.js";
import type { DemoAddresses } from "../accounts/demo-accounts.repository.js";

/** Tries at one code, as at sign-in. */
const MAX_TRIES = 5;

/** A request whose code is still out. */
export interface OpenDemoRequest extends DemoAddresses {
  readonly id: string;
  readonly leadId: string;
  readonly codeHmac: string;
  readonly codesSent: number;
}

/** A visitor's earlier request that they are correcting. */
export interface CorrectableRequest {
  readonly leadId: string;
  /** When Sales heard that they hadn't got in, so that it isn't told twice of one lead. */
  readonly salesToldAt: Date | null;
}

/** A person who asked for the demo and isn't in it. */
export interface WaitingDemoRequest {
  readonly id: string;
  readonly leadId: string;
  readonly ownerUserId: string | null;
}

/** Neither finished nor replaced. */
const OPEN = { confirmedAt: null, endedAt: null, deletedAt: null } as const;

/** The addresses go as soon as the request is over (the CHECK demo_requests_addresses_check). */
const OVER = { phone: null, email: null } as const;

/** The website's requests for the demo and the codes sent for them (D-442). */
@Injectable()
export class DemoRequestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: DemoAddresses & {
      readonly id: string;
      readonly leadId: string;
      readonly codeHmac: string;
      readonly salesToldAt: Date | null;
    },
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const codeExpiresAt = new Date(now.getTime() + ONE_TIME_CODE_TTL_MS);
    await tx.demoRequest.create({ data: { ...data, codeExpiresAt } });
  }

  async findOpen(id: string): Promise<OpenDemoRequest | null> {
    return this.prisma.demoRequest.findFirst({
      where: { id, ...OPEN },
      select: { id: true, leadId: true, phone: true, email: true, codeHmac: true, codesSent: true },
    });
  }

  /**
   * This visitor's own unconfirmed request, if its lead is still as they left it: new, nobody's, made on the website
   * since `since`. What they correct then changes it instead of leaving two.
   */
  async findCorrectable(id: string, since: Date): Promise<CorrectableRequest | null> {
    return this.prisma.demoRequest.findFirst({
      where: {
        id,
        confirmedAt: null,
        deletedAt: null,
        createdAt: { gt: since },
        lead: { status: "new", ownerUserId: null, createdBy: null, deletedAt: null },
      },
      select: { leadId: true, salesToldAt: true },
    });
  }

  /** A corrected request takes this one's place, so its code no longer works and nobody hears of it. */
  async replace(id: string, now: Date, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.demoRequest.updateMany({
      where: { id, confirmedAt: null, deletedAt: null },
      data: { ...OVER, endedAt: now, deletedAt: now },
    });
    return count === 1;
  }

  /** A new code in place of the last one; false when another one was sent meanwhile or the request is over. */
  async renewCode(request: OpenDemoRequest, codeHmac: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.demoRequest.updateMany({
      where: { id: request.id, codesSent: request.codesSent, ...OPEN },
      data: {
        codeHmac,
        codeExpiresAt: new Date(now.getTime() + ONE_TIME_CODE_TTL_MS),
        attempts: 0,
        codesSent: { increment: 1 },
      },
    });
    return count === 1;
  }

  /** Takes one of the tries at the code that is out, before it is compared, so that guesses sent at once share them. */
  async takeTry(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.demoRequest.updateMany({
      where: { id, ...OPEN, attempts: { lt: MAX_TRIES }, codeExpiresAt: { gt: now } },
      data: { attempts: { increment: 1 } },
    });
    return count === 1;
  }

  /** Spends the code, once: of two that arrive together only one opens anything. */
  async confirm(
    { id, codeHmac }: Pick<OpenDemoRequest, "id" | "codeHmac">,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.demoRequest.updateMany({
      where: { id, codeHmac, ...OPEN },
      data: { ...OVER, confirmedAt: now },
    });
    return count === 1;
  }

  /**
   * Ends the other requests whose codes went to the very same addresses, the form sent twice, so that Sales doesn't hear
   * that somebody who is in didn't get in; answers their leads.
   */
  async endSame(
    { id, phone, email }: DemoAddresses & Pick<OpenDemoRequest, "id">,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const same = await tx.demoRequest.findMany({
      where: { ...OPEN, NOT: { id }, phone, email },
      select: { id: true, leadId: true },
    });
    await tx.demoRequest.updateMany({
      where: { id: { in: same.map((one) => one.id) }, ...OPEN },
      data: { ...OVER, endedAt: now, salesToldAt: now },
    });
    return same.map(({ leadId }) => leadId);
  }

  /**
   * Those asked for before `before` whose person never got in and whom nobody at AMPM has heard of. A lead whose demo is
   * open, by Sales or by another request, isn't waiting.
   */
  async listUntold(before: Date): Promise<WaitingDemoRequest[]> {
    const rows = await this.prisma.demoRequest.findMany({
      where: {
        confirmedAt: null,
        salesToldAt: null,
        deletedAt: null,
        createdAt: { lt: before },
        lead: {
          ...{ deletedAt: null, status: { notIn: ["closed", "converted"] } },
          NOT: { convertedAccount: { deletedAt: null, status: { not: "closed" } } },
        },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, leadId: true, lead: { select: { ownerUserId: true } } },
    });
    return rows.map(({ id, leadId, lead }) => ({ id, leadId, ownerUserId: lead.ownerUserId }));
  }

  /** Records that Sales is about to hear of it; false when another run took it first. */
  async claimUntold(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.demoRequest.updateMany({
      where: { id, salesToldAt: null },
      data: { salesToldAt: now },
    });
    return count === 1;
  }

  /** Gives the claim back when nobody could be told, for the next run. */
  async releaseUntold(id: string): Promise<void> {
    await this.prisma.demoRequest.updateMany({ where: { id }, data: { salesToldAt: null } });
  }

  /** Ends the ones left since before `before`, once their last code has run out, with the addresses kept for them. */
  async endAbandoned(before: Date, now: Date): Promise<number> {
    const { count } = await this.prisma.demoRequest.updateMany({
      where: { ...OPEN, createdAt: { lt: before }, codeExpiresAt: { lt: now } },
      data: { ...OVER, endedAt: now },
    });
    return count;
  }
}
