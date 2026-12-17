import { Injectable } from "@nestjs/common";
import { CHAT_SOCKET_EVENTS, type ChatSide } from "@ampm/core";
import type { Namespace } from "socket.io";

import { AppLogger } from "../../common/logger.service.js";
import { PrincipalService } from "../../policy/principal.service.js";
import { CHAT_KEY, topicSubjects, type ConversationFacts } from "./chat-reach.js";
import { accountRoom, conversationRoom, userRoom } from "./chat-rooms.js";
import type { MessageRow } from "./chat.repository.js";
import { toMessageView } from "./chat.view.js";

/** The conversation facts a change is told on: whose it is and who reaches it. */
export interface ChangedConversation extends ConversationFacts {
  readonly id: string;
  readonly accountId: string;
}

const SIDES: readonly ChatSide[] = ["client", "staff"];

/**
 * Tells the sockets what a REST write changed (D-221): a new message to those following the
 * conversation, each side as it sees it; a read receipt to the other side; and that the conversation
 * changed to everyone who reaches it (its account's client logins, and the staff whose grants reach
 * it), with no content, so a list refetches through REST and its checks. Best effort: the write has
 * happened and is answered whatever the socket does; with Redis the namespace reaches every instance.
 */
@Injectable()
export class ChatEvents {
  private server: Namespace | null = null;

  constructor(
    private readonly principals: PrincipalService,
    private readonly logger: AppLogger,
  ) {}

  /** The gateway's namespace, once Socket.IO is up (never, in the worker). */
  attach(server: Namespace): void {
    this.server = server;
  }

  async messageSent(conversation: ChangedConversation, row: MessageRow): Promise<void> {
    await this.safely("chat.event.message", async (server) => {
      for (const side of SIDES) {
        server
          .to(conversationRoom(conversation.id, side))
          .emit(CHAT_SOCKET_EVENTS.message, toMessageView(row, side));
      }
      await this.tellReach(server, conversation);
    });
  }

  async read(conversation: ChangedConversation, reader: ChatSide, readAt: Date): Promise<void> {
    await this.safely("chat.event.read", async (server) => {
      const other: ChatSide = reader === "client" ? "staff" : "client";
      const notice = {
        conversationId: conversation.id,
        side: reader,
        readAt: readAt.toISOString(),
      };
      server.to(conversationRoom(conversation.id, other)).emit(CHAT_SOCKET_EVENTS.read, notice);
      await this.tellReach(server, conversation);
    });
  }

  async changed(conversation: ChangedConversation): Promise<void> {
    await this.safely("chat.event.changed", (server) => this.tellReach(server, conversation));
  }

  /**
   * Whether any client login of the account has the app open: a socket in its room on any instance
   * (Redis answers for the others). Without a socket server (the worker) nobody is known to be online.
   */
  async isAccountOnline(accountId: string): Promise<boolean> {
    if (!this.server) return false;
    const sockets = await this.server.in(accountRoom(accountId)).fetchSockets();
    return sockets.length > 0;
  }

  private async tellReach(server: Namespace, conversation: ChangedConversation): Promise<void> {
    const facts = {
      projectId: conversation.projectId ?? undefined,
      subjects: topicSubjects(conversation.topic),
    };
    const staff = await this.principals.staffHolding(`${CHAT_KEY}.read`, undefined, facts);
    const rooms = [
      accountRoom(conversation.accountId),
      ...staff.map((member) => userRoom(member.id)),
    ];
    server.to(rooms).emit(CHAT_SOCKET_EVENTS.conversation, { conversationId: conversation.id });
  }

  private async safely(event: string, emit: (server: Namespace) => Promise<void>): Promise<void> {
    if (!this.server) return;
    try {
      await emit(this.server);
    } catch (error) {
      this.logger.warn(event, { error: error instanceof Error ? error.message : String(error) });
    }
  }
}
