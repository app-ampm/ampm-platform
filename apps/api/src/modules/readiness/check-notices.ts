import { Injectable } from "@nestjs/common";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const FAILURE = "readiness.notice_failed";

/** What the team hears of a wedding's checks (D-402). Whoever did it is not told of it. */
@Injectable()
export class CheckNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** A check is stuck: whoever runs the wedding hears it. */
  stuck(projectId: string, actorId: string): Promise<void> {
    return this.tell("readiness.check_stuck", projectId, actorId, () => this.leads(projectId));
  }

  /** Somebody asks to go live without a check: only a Super Admin can answer. */
  asked(projectId: string, actorId: string): Promise<void> {
    const superAdmins = () => this.staff.ids(SUPER_ADMIN_ALERT_ROLES);
    return this.tell("readiness.exception_asked", projectId, actorId, superAdmins);
  }

  /** It was allowed or refused: whoever asked hears it, and whoever runs the wedding. */
  answered(projectId: string, askerId: string | null, actorId: string): Promise<void> {
    const key = "readiness.exception_answered";
    return this.tell(key, projectId, actorId, () => this.withLeads(projectId, askerId));
  }

  /** It is over, so the check is open again: whoever sees to it hears it, and whoever runs the wedding. */
  ended(projectId: string, ownerId: string | null, actorId: string | null): Promise<void> {
    const key = "readiness.exception_ended";
    return this.tell(key, projectId, actorId, () => this.withLeads(projectId, ownerId));
  }

  private async tell(
    key: string,
    projectId: string,
    actorId: string | null,
    who: () => Promise<readonly string[]>,
  ): Promise<void> {
    const others = async () => [...new Set(await who())].filter((id) => id !== actorId);
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(others, key, wedding, FAILURE);
  }

  private async leads(projectId: string): Promise<string[]> {
    const seats = await this.records.teamsOf([projectId]);
    return seats.filter(({ isLead }) => isLead).map(({ id }) => id);
  }

  /** This person while they are still on the wedding, with whoever runs it. */
  private async withLeads(projectId: string, userId: string | null): Promise<string[]> {
    const seats = await this.records.teamsOf([projectId]);
    return seats.filter(({ id, isLead }) => isLead || id === userId).map(({ id }) => id);
  }
}
