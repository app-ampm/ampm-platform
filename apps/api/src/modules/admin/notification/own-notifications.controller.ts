import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import {
  ownNotificationQuery,
  uuid,
  type NotificationPage,
  type NotificationView,
  type OwnNotificationCount,
  type OwnNotificationQuery,
  type OwnNotificationsMarked,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CLIENT_READS, CLIENT_WRITES } from "../../../common/rate-limit/route-limits.js";
import { ZodParams, ZodQuery } from "../../../common/zod.js";
import { AuditExempt, CallerChecked, CurrentPrincipal } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { OwnNotificationsService } from "./own-notifications.service.js";

const notificationParam = z.object({ notificationId: uuid });
type NotificationParam = z.infer<typeof notificationParam>;

/** Marking one's own notice read changes nothing anyone else sees; the row's status is the record. */
const READ_RECEIPT =
  "a read receipt on the caller's own in-app notice; the notice's status records it, not a §9 action";

/**
 * `/me/notifications`: the signed-in principal's own inbox, for staff, clients and demo prospects alike
 * (W2 slice 2a, D-209). Authenticated but not @RequirePermission: a client or the demo holds no staff
 * key, so the service decides per principal type (staff through the Notifications log row, the others
 * through §6) and every refusal is a 404. The Super Admin's whole log stays at `GET /notifications`.
 */
@Controller("me/notifications")
@RateLimit(CLIENT_READS)
@CallerChecked(
  "everybody signed in, about their own notices: ownInboxReader gives the one id it reads",
)
export class OwnNotificationsController {
  constructor(private readonly inbox: OwnNotificationsService) {}

  @Get()
  list(
    @ZodQuery(ownNotificationQuery) query: OwnNotificationQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NotificationPage> {
    return this.inbox.list(principal, query);
  }

  @Get("unread-count")
  unreadCount(@CurrentPrincipal() principal: Principal): Promise<OwnNotificationCount> {
    return this.inbox.unreadCount(principal);
  }

  @Post("read-all")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(READ_RECEIPT)
  markAllRead(@CurrentPrincipal() principal: Principal): Promise<OwnNotificationsMarked> {
    return this.inbox.markAllRead(principal);
  }

  @Post(":notificationId/read")
  @HttpCode(200)
  @RateLimit(CLIENT_WRITES)
  @AuditExempt(READ_RECEIPT)
  markRead(
    @ZodParams(notificationParam) params: NotificationParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<NotificationView> {
    return this.inbox.markRead(principal, params.notificationId);
  }
}
