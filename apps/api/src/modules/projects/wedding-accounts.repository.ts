import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { ClientAccountStatus, Prisma } from "../../generated/prisma/client.js";

/** The accounts a wedding can be made for: live, never the demo's (A-28), open or not yet started. */
const READY = {
  deletedAt: null,
  isDemo: false,
  status: { in: ["prospect", "active"] as ClientAccountStatus[] },
};
const MAX_FOUND = 20;

/**
 * The clients given to this person: their lead is this person's, or this person is on the team of a wedding of
 * theirs. No person asked about means any client.
 */
function givenTo(userId: string | undefined): Prisma.ClientAccountWhereInput {
  if (userId === undefined) return {};
  const member = { userId, status: "active", deletedAt: null } as const;
  const wedding = { deletedAt: null, members: { some: member } };
  return { OR: [{ lead: { ownerUserId: userId } }, { weddingProjects: { some: wedding } }] };
}

/**
 * What creating a wedding reads of the client accounts: the recorded cross-module read shortcut (D-063),
 * narrowed to the account's name, its status and its rough dates. Never a contact, a note or a billing
 * field, since a Project Manager who may create a wedding may not read an account.
 */
@Injectable()
export class WeddingAccountsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * An account's status, or null when there is no such account (the demo's counts as none), or none of those
   * given to `clientsOf`.
   */
  async statusOf(accountId: string, clientsOf?: string): Promise<ClientAccountStatus | null> {
    const row = await this.prisma.clientAccount.findFirst({
      where: { id: accountId, deletedAt: null, isDemo: false, ...givenTo(clientsOf) },
      select: { status: true },
    });
    return row ? row.status : null;
  }

  /** The accounts whose name, or couple's names, hold these words, by name; only those given to `clientsOf`. */
  search(words: string, clientsOf?: string): Promise<{ id: string; name: string }[]> {
    const like = { contains: words, mode: "insensitive" } as const;
    return this.prisma.clientAccount.findMany({
      where: {
        ...READY,
        AND: [{ OR: [{ name: like }, { coupleNames: like }] }, givenTo(clientsOf)],
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: MAX_FOUND,
      select: { id: true, name: true },
    });
  }

  /** One account a wedding can be made for, with the rough dates the client gave; only one given to `clientsOf`. */
  find(accountId: string, clientsOf?: string) {
    return this.prisma.clientAccount.findFirst({
      where: { ...READY, id: accountId, ...givenTo(clientsOf) },
      select: { id: true, name: true, tentativeDateFrom: true, tentativeDateTo: true },
    });
  }
}
