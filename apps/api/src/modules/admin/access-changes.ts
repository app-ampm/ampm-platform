import { Injectable } from "@nestjs/common";
import { STAFF_ROLES } from "@ampm/policy";

import { CodeAgain } from "../auth/code-again.service.js";
import { NoticeSender } from "./notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "./notification/staff-alert-recipients.js";

/** Whether these role keys make somebody a Super Admin. */
export const isSuperAdminByKeys = (roleKeys: readonly string[]): boolean =>
  roleKeys.includes(STAFF_ROLES.SA.key);

/**
 * What goes with a change of what a colleague may open, or of how they sign in (D-447): the authenticator code of whoever
 * makes it, as on the Developer page, and a word to every Super Admin when it is about one of them.
 *
 * @example
 * const spendCode = await this.access.confirm(actorId, request.code); // refuses a wrong one
 * assertItCanBeDone();                                                // a refusal here leaves the code good
 * await spendCode();                                                  // and now it is used
 */
@Injectable()
export class AccessChanges {
  constructor(
    private readonly codeAgain: CodeAgain,
    private readonly sender: NoticeSender,
    private readonly staff: StaffAlertRecipients,
  ) {}

  async confirm(actorId: string, code: string | undefined): Promise<() => Promise<void>> {
    const step = await this.codeAgain.match(actorId, code);
    return () => this.codeAgain.spend(actorId, step);
  }

  /** Somebody was given the role, or got it back with their account. */
  superAdminAdded(userId: string): Promise<void> {
    return this.tell("system.super_admin_added", userId);
  }

  /** The sign-in of one of them was reset, or goes to another email. */
  superAdminSignInChanged(userId: string): Promise<void> {
    return this.tell("system.super_admin_sign_in", userId);
  }

  /** Every one of them, whoever did it too: what somebody else does in their name is seen that way. */
  private tell(key: string, userId: string): Promise<void> {
    const who = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    const user = { entityType: "user", entityId: userId };
    return this.sender.tell(who, key, user, "access_changes.notice_failed");
  }
}
