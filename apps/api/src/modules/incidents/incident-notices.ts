import { Injectable } from "@nestjs/common";
import { isIncidentSerious, type IncidentSeverity } from "@ampm/core";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { INCIDENTS } from "./incident-keys.js";
import type { IncidentRow } from "./incidents.repository.js";

const FAILURE = "incidents.notice_failed";

/** Which wedding, and who did it: nobody is told of what they did themselves; null for the system. */
export interface IncidentActor {
  readonly projectId: string;
  readonly actorId: string | null;
}

type Told = Pick<IncidentRow, "reportedByUserId" | "assignedUserId" | "severity">;

/** Who hears what of an incident (D-411). */
@Injectable()
export class IncidentNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly readers: TeamReaders,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** There is one: whoever runs the wedding hears it, unless it is only to be written down or already theirs. */
  async reported(
    by: IncidentActor,
    severity: IncidentSeverity,
    holderId: string | null,
  ): Promise<void> {
    if (severity === "low") return;
    const key = isIncidentSerious(severity) ? "incidents.serious" : "incidents.reported";
    const others = async () => (await this.runners(by.projectId)).filter((id) => id !== holderId);
    await this.tell(key, by, others);
  }

  /** It is somebody's now. */
  given(by: IncidentActor, holderId: string | null): Promise<void> {
    return this.tell("incidents.given", by, () => this.stillOn(by.projectId, [holderId]));
  }

  /** It went up: every Super Admin hears it, and whoever runs the wedding. */
  wentUp(by: IncidentActor): Promise<void> {
    const everyone = async () => {
      const [seniors, runners] = await Promise.all([
        this.staff.ids(SUPER_ADMIN_ALERT_ROLES),
        this.runners(by.projectId),
      ]);
      return [...seniors, ...runners];
    };
    return this.tell("incidents.went_up", by, everyone);
  }

  /** Somebody wrote about it: whoever reported it hears so, and whoever has it. */
  said(by: IncidentActor, incident: Told): Promise<void> {
    const { reportedByUserId, assignedUserId } = incident;
    const both = () => this.stillOn(by.projectId, [reportedByUserId, assignedUserId]);
    return this.tell("incidents.said", by, both);
  }

  /** It is fixed: whoever reported it hears so, and whoever heard that there was one. */
  fixed(by: IncidentActor, { reportedByUserId, severity }: Told): Promise<void> {
    const { projectId } = by;
    return this.tell("incidents.fixed", by, () =>
      severity === "low"
        ? this.stillOn(projectId, [reportedByUserId])
        : this.runnersAnd(projectId, reportedByUserId),
    );
  }

  /** It is back: whoever had it hears so, and whoever runs the wedding. */
  reopened(by: IncidentActor, { assignedUserId }: Told): Promise<void> {
    return this.tell("incidents.reopened", by, () => this.runnersAnd(by.projectId, assignedUserId));
  }

  private async tell(
    key: string,
    { projectId, actorId }: IncidentActor,
    who: () => Promise<readonly string[]>,
  ): Promise<void> {
    const others = async () => [...new Set(await who())].filter((id) => id !== actorId);
    const wedding = { entityType: "wedding_project", entityId: projectId };
    await this.sender.tell(others, key, wedding, FAILURE);
  }

  /** Whoever runs the wedding: those of its team who may give an incident to somebody. */
  private async runners(projectId: string): Promise<string[]> {
    return (await this.readers.on(projectId, `${INCIDENTS}.update`)).map(({ id }) => id);
  }

  private async runnersAnd(projectId: string, userId: string | null): Promise<string[]> {
    const [runners, others] = await Promise.all([
      this.runners(projectId),
      this.stillOn(projectId, [userId]),
    ]);
    return [...runners, ...others];
  }

  /** Those of them who still read the wedding's incidents: its team, and the Super Admins. */
  private async stillOn(projectId: string, userIds: readonly (string | null)[]): Promise<string[]> {
    const [team, seniors] = await Promise.all([
      this.readers.on(projectId, `${INCIDENTS}.read`),
      this.staff.ids(SUPER_ADMIN_ALERT_ROLES),
    ]);
    const here = new Set([...team.map(({ id }) => id), ...seniors]);
    return userIds.filter((id): id is string => id !== null && here.has(id));
  }
}
