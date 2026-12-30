import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import type { PrismaService } from "../../db/prisma.service.js";
import type { Env } from "../../env.js";
import type {
  NotificationService,
  QueueNotification,
} from "../admin/notification/notification.service.js";
import type { WeddingAbout } from "../projects/wedding-about.service.js";
import { ChatAwayNotices } from "./chat-away.js";
import type { ChatEvents } from "./chat-events.js";
import type { ChatRepository, ConversationRow, MessageRow } from "./chat.repository.js";

const CONVERSATION = {
  ...{ id: "c-1", accountId: "acc-1", projectId: null, subject: "Menus" },
} as ConversationRow;
const MESSAGE = { id: "m-2", body: "The private reply", sender: { name: "Ritu" } } as MessageRow;

function notices(options: { otherUnread: boolean; online: boolean }) {
  const queued: QueueNotification[] = [];
  const prisma = {
    user: { findMany: vi.fn(async () => [{ id: "u-1", name: "Ananya" }]) },
  } as unknown as PrismaService;
  const chat = {
    hasOtherUnread: vi.fn(async () => options.otherUnread),
  } as unknown as ChatRepository;
  const events = { isAccountOnline: vi.fn(async () => options.online) } as unknown as ChatEvents;
  const notifications = {
    queue: vi.fn(async (input: QueueNotification) => {
      queued.push(input);
      return { suppressed: false, notificationId: "n-1" };
    }),
  } as unknown as NotificationService;
  const logger = { warn: vi.fn() } as unknown as AppLogger;
  const env = { WEB_APP_URL: "https://app.example.test" } as Env;
  const weddings = { readBy: async () => ["w-1"] } as unknown as WeddingAbout;
  const away = new ChatAwayNotices(prisma, chat, events, weddings, notifications, logger, env);
  return { away, queued };
}

describe("ChatAwayNotices (D-222)", () => {
  it("tells each login who replied and about what, with a link, never the message, WhatsApp first (D-244)", async () => {
    const { away, queued } = notices({ otherUnread: false, online: false });
    await away.afterStaffReply(CONVERSATION, MESSAGE);
    expect(queued).toEqual([
      expect.objectContaining({
        recipientId: "u-1",
        channel: "whatsapp",
        templateKey: "chat.message",
        entityType: "conversation",
        entityId: "c-1",
        variables: {
          name: "Ananya",
          sender: "Ritu",
          subject: "Menus",
          conversationUrl: "https://app.example.test/portal/chat/c-1",
        },
      }),
      // The push beside it (D-245) names neither who replied nor the subject.
      {
        recipientType: "user",
        recipientId: "u-1",
        channel: "push",
        eventType: "chat.message",
        templateKey: "chat.message",
        entityType: "conversation",
        entityId: "c-1",
      },
    ]);
    expect(JSON.stringify(queued)).not.toContain("The private reply");
  });

  it("tells of a wedding's conversation only those who still read that wedding (D-448)", async () => {
    const { away, queued } = notices({ otherUnread: false, online: false });
    await away.afterStaffReply({ ...CONVERSATION, projectId: "w-2" }, MESSAGE);
    expect(queued).toEqual([]);
    await away.afterStaffReply({ ...CONVERSATION, projectId: "w-1" }, MESSAGE);
    expect(queued).toHaveLength(2);
  });

  it("sends nothing while an earlier reply is unread, or while an app of the account is open", async () => {
    for (const options of [
      { otherUnread: true, online: false },
      { otherUnread: false, online: true },
    ]) {
      const { away, queued } = notices(options);
      await away.afterStaffReply(CONVERSATION, MESSAGE);
      expect(queued).toEqual([]);
    }
  });
});
