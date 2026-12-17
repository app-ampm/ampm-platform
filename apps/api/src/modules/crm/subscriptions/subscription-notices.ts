import { Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { PrincipalService } from "../../../policy/principal.service.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { StaffAlertRecipients } from "../../admin/notification/staff-alert-recipients.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";

/** Who hears of a subscription's change besides the client logins and the account's Sales (Flow 12). */
export interface NoticeOptions {
  /** Re-read the client logins' entitlements: the change opened or closed modules. */
  readonly invalidate: boolean;
  /** Finance hears too (`<key>.finance`): a suspension and its resumption (Flow 12, D-214). */
  readonly finance?: boolean;
  /** The staff member who made the change, who needs no notice of it. */
  readonly actorId?: string | null;
}

/**
 * The Flow 12 notices of a subscription's change (D-203, D-214): the account's client logins get
 * `<key>`, its Sales `<key>.sales` and, when asked, Finance `<key>.finance`, all in-app. Staff get the
 * account as the subject, so the notice leads to the client. A failed notice is logged, never thrown:
 * the change it reports has already happened.
 *
 * @example
 * await notices.afterChange(accountId, "subscription.suspended", { invalidate: true, finance: true });
 */
@Injectable()
export class SubscriptionNotices {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly principals: PrincipalService,
    private readonly notifications: NotificationService,
    private readonly staff: StaffAlertRecipients,
    private readonly logger: AppLogger,
  ) {}

  async afterChange(accountId: string, key: string, options: NoticeOptions): Promise<void> {
    const userIds = await this.subscriptions.accountClientUserIds(accountId);
    for (const userId of userIds) {
      if (options.invalidate) this.principals.invalidateEntitlements(userId);
      await this.notify(userId, key, { type: "user", id: userId });
    }
    const account = { type: "client_account", id: accountId };
    const salesIds = await this.lookup(accountId, () =>
      this.subscriptions.accountSalesUserIds(accountId),
    );
    const financeIds = options.finance
      ? await this.lookup(accountId, () => this.staff.ids(["FA"]))
      : [];
    for (const salesId of salesIds.filter((id) => id !== options.actorId)) {
      await this.notify(salesId, `${key}.sales`, account);
    }
    for (const financeId of financeIds.filter((id) => id !== options.actorId)) {
      await this.notify(financeId, `${key}.finance`, account);
    }
  }

  /** Re-read the account's client logins' entitlements, telling no one (a renewed client, D-217). */
  async refresh(accountId: string): Promise<void> {
    const userIds = await this.subscriptions.accountClientUserIds(accountId);
    for (const userId of userIds) this.principals.invalidateEntitlements(userId);
  }

  /** Finance alone, about an account (D-214): a capture on a cancelled subscription. */
  async toFinance(accountId: string, key: string): Promise<void> {
    const financeIds = await this.lookup(accountId, () => this.staff.ids(["FA"]));
    for (const financeId of financeIds) {
      await this.notify(financeId, key, { type: "client_account", id: accountId });
    }
  }

  private async lookup(accountId: string, find: () => Promise<string[]>): Promise<string[]> {
    return find().catch((error: unknown) => {
      this.logger.warn("crm.subscription.staff_lookup_failed", { accountId, error: String(error) });
      return [];
    });
  }

  private async notify(
    userId: string,
    key: string,
    subject: { type: string; id: string },
  ): Promise<void> {
    try {
      await this.notifications.queue({
        recipientType: "user",
        recipientId: userId,
        channel: "in_app",
        eventType: key,
        templateKey: key,
        entityType: subject.type,
        entityId: subject.id,
      });
    } catch (error) {
      this.logger.warn("crm.subscription.notice_failed", { key, error: String(error) });
    }
  }
}
