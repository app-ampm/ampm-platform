import { Inject, Injectable } from "@nestjs/common";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { NoticeSender } from "../notification/notice-sender.js";
import { NotificationService } from "../notification/notification.service.js";
import type { StaffUserRow } from "./staff-users.repository.js";

/** The email that carries someone's link to set up their account. */
const INVITE_TEMPLATE = "staff.invite";

/**
 * The invite email of someone joining the team: sending it, and knowing when it did not arrive (D-277).
 */
@Injectable()
export class StaffInviteSender {
  constructor(
    private readonly notifications: NotificationService,
    private readonly notices: NoticeSender,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Queues the invite once the person and their link are saved. Best effort: a queue that refuses it
   * cannot be mistaken for a clashing email or undo the account. It is logged as `event`, and the person
   * can be invited again.
   *
   * @example
   * await invites.send({ id, name }, inviteToken, "staff.invite.notify_failed");
   */
  async send(
    person: Pick<StaffUserRow, "id" | "name">,
    inviteToken: string,
    event: string,
  ): Promise<void> {
    try {
      await this.notifications.queue({
        recipientType: "user",
        recipientId: person.id,
        channel: "email",
        eventType: "staff.invited",
        templateKey: INVITE_TEMPLATE,
        entityType: "user",
        entityId: person.id,
        variables: {
          name: person.name,
          activationUrl: `${this.env.WEB_APP_URL}/activate#token=${encodeURIComponent(inviteToken)}`,
        },
      });
    } catch (error) {
      this.logger.warn(event, { userId: person.id, error: String(error) });
    }
  }

  /** Whoever of these is still invited and whose latest invite never reached them. */
  async failedAmong(people: readonly StaffUserRow[]): Promise<ReadonlySet<string>> {
    const waiting = people.filter((person) => person.status === "invited").map(({ id }) => id);
    if (waiting.length === 0) return new Set();
    return this.notices.undelivered(waiting, INVITE_TEMPLATE);
  }
}
