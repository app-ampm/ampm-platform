import { Injectable } from "@nestjs/common";
import {
  errors,
  notificationPage,
  type CursorQuery,
  type NotificationPage,
  type NotificationView,
  type OwnNotificationCount,
  type OwnNotificationsMarked,
} from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import { toNotificationView } from "./notification.service.js";
import { ownInboxReader } from "./own-inbox-access.js";
import { OwnNotificationsRepository } from "./own-notifications.repository.js";

/**
 * Every principal's own inbox (W2 slice 2a, D-209): the in-app notices addressed to them, the unread
 * count for a badge, and marking one or all read. Staff read theirs through the Notifications log row
 * at own scope; a client or demo prospect through §6 "Notifications (own inbox)". Marking read is a
 * read receipt, so the read grant covers it (§6 preamble). Every query is scoped to the caller's user
 * id, so nobody reaches another's notice, and any refusal is the 404 of a missing one (security.md).
 */
@Injectable()
export class OwnNotificationsService {
  constructor(private readonly inbox: OwnNotificationsRepository) {}

  async list(principal: Principal, query: CursorQuery): Promise<NotificationPage> {
    const userId = ownInboxReader(principal);
    const result = await this.inbox.list(userId, query.limit, query.cursor);
    return notificationPage.parse({
      items: result.rows.map(toNotificationView),
      nextCursor: result.nextCursor,
    });
  }

  async unreadCount(principal: Principal): Promise<OwnNotificationCount> {
    return { unread: await this.inbox.countUnread(ownInboxReader(principal)) };
  }

  async markRead(principal: Principal, id: string): Promise<NotificationView> {
    const userId = ownInboxReader(principal);
    if (!(await this.inbox.find(userId, id))) throw errors.notFound("No such notification");
    await this.inbox.markRead(userId, id);
    const row = await this.inbox.find(userId, id);
    if (!row) throw errors.notFound("No such notification");
    return toNotificationView(row);
  }

  async markAllRead(principal: Principal): Promise<OwnNotificationsMarked> {
    return { marked: await this.inbox.markAllRead(ownInboxReader(principal)) };
  }
}
