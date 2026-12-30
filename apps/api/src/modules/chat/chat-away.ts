import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../common/logger.service.js";
import { findAccountActiveLogins, type AccountLogin } from "../../db/account-lookup.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { NotificationService } from "../admin/notification/notification.service.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";
import { ChatEvents } from "./chat-events.js";
import type { ConversationRow, MessageRow } from "./chat.repository.js";
import { ChatRepository } from "./chat.repository.js";
import { unreadFrom } from "./chat.view.js";

/** The notice's event type and template (core NOTIFICATION_TOPICS "chat", CONFIG_REGISTRY templates). */
export const CHAT_AWAY_NOTICE = "chat.message";

/**
 * Live chat's fallback (W4 slice 4c, D-222): when AMPM replies and no app of the account is open (no
 * socket in its room, on any instance), its active logins who reach the conversation (D-448) are told, once per
 * run of unread replies: only for the first reply they have not read, so a conversation sends one notice until they read it.
 * It goes by WhatsApp to a login who opted in once WhatsApp can carry it, else by email (D-244), and
 * names who replied and the subject, never the message; a push, which names neither, goes to their phones
 * beside it (D-245). Each login's preference for the
 * "Messages from AMPM" topic decides (NotificationService). Best effort: the reply is already sent.
 */
@Injectable()
export class ChatAwayNotices {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatRepository,
    private readonly events: ChatEvents,
    private readonly weddings: WeddingAbout,
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async afterStaffReply(conversation: ConversationRow, message: MessageRow): Promise<void> {
    try {
      if (await this.chat.hasOtherUnread(conversation.id, message.id, unreadFrom("client"))) return;
      if (await this.events.isAccountOnline(conversation.accountId)) return;
      const sender = message.sender?.name ?? "AMPM";
      const conversationUrl = `${this.env.WEB_APP_URL}/portal/chat/${conversation.id}`;
      for (const login of await this.readersOf(conversation)) {
        const notice = {
          recipientType: "user",
          recipientId: login.id,
          eventType: CHAT_AWAY_NOTICE,
          templateKey: CHAT_AWAY_NOTICE,
          entityType: "conversation",
          entityId: conversation.id,
        } as const;
        const variables = {
          name: login.name,
          sender,
          subject: conversation.subject,
          conversationUrl,
        };
        // WhatsApp when the client opted in and it can go; email otherwise (D-244).
        await this.notifications.queue({ ...notice, channel: "whatsapp", variables });
        await this.notifications.queue({ ...notice, channel: "push" });
      }
    } catch (error) {
      this.logger.warn("chat.away_notice_failed", {
        conversationId: conversation.id,
        error: String(error),
      });
    }
  }

  private async readersOf({ accountId, projectId }: ConversationRow): Promise<AccountLogin[]> {
    const logins = await findAccountActiveLogins(this.prisma, accountId);
    if (projectId === null) return logins;
    const read = await Promise.all(logins.map(({ id }) => this.weddings.readBy(id)));
    return logins.filter((_, index) => read[index]?.includes(projectId));
  }
}
