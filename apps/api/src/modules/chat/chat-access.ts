import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import { findAccountIdForUser } from "../../db/account-lookup.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { clientCan, staffCan, staffReach, type ChatAction } from "./chat-reach.js";
import { ChatRepository, type ConversationRow } from "./chat.repository.js";
import type { ChatSide } from "./chat.view.js";

const NOT_FOUND = "No such conversation";

/**
 * Who reaches which conversations, for each action (D-220): a client their own account's, by their
 * §6 row, and of those about a wedding only the ones about a wedding they are on and still read (note 55, D-448);
 * staff by §5.9 row 259 through the engine (chat-reach.ts). Anything out of reach is the 404 of a missing
 * conversation (denial equals absence).
 */
@Injectable()
export class ChatAccess {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatRepository,
    private readonly weddings: WeddingAbout,
  ) {}

  /** The reader's side; a system or guest caller has none here. */
  side(principal: Principal): ChatSide {
    if (principal.type === "client") return "client";
    if (principal.type === "staff") return "staff";
    throw errors.notFound(NOT_FOUND);
  }

  /** Who is acting and from which side: the client or staff user who sends, closes or assigns. */
  actor(principal: Principal): { side: ChatSide; userId: string } {
    if (principal.type === "client" || principal.type === "staff") {
      return { side: principal.type, userId: principal.userId };
    }
    throw errors.notFound(NOT_FOUND);
  }

  /** The client's own account, when their row grants the action; otherwise the 404. */
  async clientAccount(principal: Principal, action: ChatAction): Promise<string> {
    if (!clientCan(principal, action) || principal.type !== "client")
      throw errors.notFound(NOT_FOUND);
    const accountId = await findAccountIdForUser(this.prisma, principal.userId);
    if (!accountId) throw errors.notFound(NOT_FOUND);
    return accountId;
  }

  /** The conversations the action reaches, as a filter that may match none; the 404 without the right. */
  async reach(principal: Principal, action: ChatAction): Promise<Prisma.ConversationWhereInput> {
    if (principal.type === "client") {
      const accountId = await this.clientAccount(principal, action);
      const projectId = { in: await this.weddings.readBy(principal.userId) };
      return { accountId, OR: [{ projectId: null }, { projectId }] };
    }
    const where = staffReach(principal, action);
    if (!where) throw errors.notFound(NOT_FOUND);
    return where;
  }

  /**
   * One conversation for the action. A member of staff who may read it but not act gets a 403; anyone
   * who may not read it, the 404 of a missing one.
   */
  async conversation(
    principal: Principal,
    id: string,
    action: ChatAction,
  ): Promise<ConversationRow> {
    const row = await this.chat.find(id, await this.reach(principal, "read"));
    if (!row) throw errors.notFound(NOT_FOUND);
    if (action === "read") return row;
    const allowed =
      principal.type === "client" ? clientCan(principal, action) : staffCan(principal, action, row);
    if (!allowed) throw errors.forbidden("You may read this conversation but not change it");
    return row;
  }
}
