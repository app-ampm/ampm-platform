import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { ClientAccountStatus } from "../../generated/prisma/client.js";

/** The accounts a wedding can be made for: live, never the demo's (A-28), open or not yet started. */
const READY = {
  deletedAt: null,
  isDemo: false,
  status: { in: ["prospect", "active"] as ClientAccountStatus[] },
};
const MAX_FOUND = 20;

/**
 * What creating a wedding reads of the client accounts: the recorded cross-module read shortcut (D-063),
 * narrowed to the account's name, its status and its rough dates. Never a contact, a note or a billing
 * field, since a Project Manager who may create a wedding may not read an account.
 */
@Injectable()
export class WeddingAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** An account's status, or null when there is no such account (the demo's counts as none). */
  async statusOf(accountId: string): Promise<ClientAccountStatus | null> {
    const row = await this.prisma.clientAccount.findFirst({
      where: { id: accountId, deletedAt: null, isDemo: false },
      select: { status: true },
    });
    return row ? row.status : null;
  }

  /** The accounts whose name, or couple's names, hold these words, by name. */
  search(words: string): Promise<{ id: string; name: string }[]> {
    const like = { contains: words, mode: "insensitive" } as const;
    return this.prisma.clientAccount.findMany({
      where: { ...READY, OR: [{ name: like }, { coupleNames: like }] },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: MAX_FOUND,
      select: { id: true, name: true },
    });
  }

  /** One account a wedding can be made for, with the rough dates the client gave. */
  find(accountId: string) {
    return this.prisma.clientAccount.findFirst({
      where: { ...READY, id: accountId },
      select: { id: true, name: true, tentativeDateFrom: true, tentativeDateTo: true },
    });
  }
}
