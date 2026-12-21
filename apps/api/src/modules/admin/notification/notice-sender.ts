import { Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { NotificationRepository } from "./notification.repository.js";
import { NotificationService } from "./notification.service.js";

/** The record a notice opens. */
export interface NoticeSubject {
  readonly entityType: string;
  readonly entityId: string;
}

/**
 * Tells people, in the app, that something they care about has changed (with the push and the email that go
 * beside a notice, D-245, D-250, D-253). For a sender that runs after its change commits: finding the
 * people or queueing the notice may fail, which is logged under `failure` and never reaches the change.
 *
 * @example
 * await sender.tell(() => staff.ids(["HT"]), "enquiry.submitted",
 *   { entityType: "hotel_enquiry", entityId }, "consultancy.enquiry.notice_failed");
 */
@Injectable()
export class NoticeSender {
  constructor(
    private readonly notifications: NotificationService,
    private readonly sent: NotificationRepository,
    private readonly logger: AppLogger,
  ) {}

  async tell(
    who: () => Promise<readonly string[]>,
    key: string,
    subject: NoticeSubject,
    failure: string,
  ): Promise<void> {
    try {
      const recipientIds = await who();
      await Promise.all(
        recipientIds.map((recipientId) =>
          this.notifications.queue({
            recipientType: "user",
            recipientId,
            channel: "in_app",
            eventType: key,
            templateKey: key,
            entityType: subject.entityType,
            entityId: subject.entityId,
          }),
        ),
      );
    } catch (error) {
      this.logger.warn(failure, { key, entityId: subject.entityId, error: String(error) });
    }
  }

  /**
   * The people not yet told this about this record since `since`: for a sender that tells several quick
   * changes as one (D-265).
   *
   * @example
   * const ids = await sender.notToldSince(logins, "booking.step_added", enquiryId, anHourAgo);
   */
  async notToldSince(
    userIds: readonly string[],
    key: string,
    entityId: string,
    since: Date,
  ): Promise<string[]> {
    const told = await this.sent.toldSince(userIds, key, entityId, since);
    return userIds.filter((id) => !told.has(id));
  }

  /**
   * Whose latest email of this template could not be delivered: refused by the provider, bounced, or
   * given up on after every attempt (D-277).
   *
   * @example
   * const failed = await sender.undelivered([user.id], "staff.invite");
   */
  undelivered(userIds: readonly string[], key: string): Promise<ReadonlySet<string>> {
    return this.sent.undeliveredEmails(userIds, key);
  }
}
