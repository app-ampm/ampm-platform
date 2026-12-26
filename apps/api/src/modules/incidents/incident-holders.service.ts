import { Injectable } from "@nestjs/common";
import { errors, type IncidentHolderSent } from "@ampm/core";

import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { INCIDENTS } from "./incident-keys.js";

/** Who has an incident, as it is stored, with the name its line keeps. */
export interface StoredIncidentHolder {
  readonly assignedUserId: string | null;
  readonly assignedName: string | null;
  readonly assignedPhone: string | null;
  readonly toName: string | null;
}

const NOBODY: StoredIncidentHolder = {
  assignedUserId: null,
  assignedName: null,
  assignedPhone: null,
  toName: null,
};

/** Whom an incident may be given to: the wedding's own people, a Super Admin, or a name for anybody else. */
@Injectable()
export class IncidentHolders {
  constructor(
    private readonly readers: TeamReaders,
    private readonly staff: StaffAlertRecipients,
  ) {}

  /** As it is stored; refuses, on its field, somebody who could not open it. */
  async toStored(
    projectId: string,
    holder: IncidentHolderSent | null,
  ): Promise<StoredIncidentHolder> {
    const held = await this.find(projectId, holder);
    if (held) return held;
    const message = "Choose someone who is on this wedding";
    throw errors.validation([{ path: "holder", message }]);
  }

  /** The same for one reported without a signal (D-413): it is nobody's where whoever was chosen has left meanwhile. */
  async ifThere(
    projectId: string,
    holder: IncidentHolderSent | null,
  ): Promise<StoredIncidentHolder> {
    return (await this.find(projectId, holder)) ?? NOBODY;
  }

  private async find(
    projectId: string,
    holder: IncidentHolderSent | null,
  ): Promise<StoredIncidentHolder | null> {
    if (!holder) return NOBODY;
    if ("name" in holder) {
      const { name, phone } = holder;
      return { assignedUserId: null, assignedName: name, assignedPhone: phone, toName: name };
    }
    const [team, seniors] = await Promise.all([
      this.readers.on(projectId, `${INCIDENTS}.read`),
      this.staff.people(SUPER_ADMIN_ALERT_ROLES),
    ]);
    const person = [...team, ...seniors].find(({ id }) => id === holder.userId);
    return person ? { ...NOBODY, assignedUserId: person.id, toName: person.name } : null;
  }
}
