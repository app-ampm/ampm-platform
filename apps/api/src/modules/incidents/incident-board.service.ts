import { Injectable } from "@nestjs/common";
import type { ClientIncidentList, WeddingIncidents } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import {
  StaffAlertRecipients,
  SUPER_ADMIN_ALERT_ROLES,
} from "../admin/notification/staff-alert-recipients.js";
import { toDayFunction } from "../functions/day-function.view.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { INCIDENTS } from "./incident-keys.js";
import { IncidentsRepository } from "./incidents.repository.js";
import { toClientIncident, toIncident } from "./incidents.view.js";

/** The incidents of a wedding (TW-75, D-411): all of them for AMPM's own, and for the family what they are shown. */
@Injectable()
export class IncidentBoard {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly incidents: IncidentsRepository,
    private readonly readers: TeamReaders,
    private readonly staff: StaffAlertRecipients,
    private readonly families: ClientWeddingsService,
    private readonly config: ConfigService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingIncidents> {
    await this.records.require(principal, access, projectId);
    return this.read(projectId);
  }

  /** The page after a change of it. */
  async read(projectId: string): Promise<WeddingIncidents> {
    const [functions, rows, people, seniors, policy] = await Promise.all([
      this.functions.list(projectId),
      this.incidents.list(projectId),
      this.readers.withPhones(projectId, `${INCIDENTS}.read`),
      this.staff.people(SUPER_ADMIN_ALERT_ROLES),
      this.config.get("wedding_day.incidents"),
    ]);
    const incidents = rows.map((row) => toIncident(row, policy));
    return { functions: functions.map(toDayFunction), incidents, people, seniors };
  }

  /** For the family: the title of each one they are shown, and whether it is fixed. */
  async forFamily(principal: Principal, projectId: string): Promise<ClientIncidentList> {
    await this.families.requireOwn(principal, projectId);
    return { items: (await this.incidents.shown(projectId)).map(toClientIncident) };
  }
}
