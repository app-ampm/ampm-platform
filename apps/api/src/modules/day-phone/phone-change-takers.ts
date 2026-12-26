import { Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  errors,
  isGuestListOn,
  type PhoneChange,
  type PhoneChangeKind,
  type PhoneChangeOf,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PERMISSION, type PermissionRequirement } from "../../policy/decorators.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { refusalFor } from "../../policy/refusal.js";
import { accessTo } from "../../policy/route-access.js";
import { ConfigService } from "../admin/config/config.service.js";
import { IncidentMoves } from "../incidents/incident-moves.service.js";
import { IncidentsController } from "../incidents/incidents.controller.js";
import { Incidents } from "../incidents/incidents.service.js";
import { CheckMarks } from "../readiness/check-marks.service.js";
import { ReadinessController } from "../readiness/readiness.controller.js";
import { CueMoves } from "../run-of-show/cue-moves.service.js";
import { RunOfShowController } from "../run-of-show/run-of-show.controller.js";
import { TaskStatusService } from "../tasks/task-status.service.js";
import { TasksController } from "../tasks/tasks.controller.js";
import { Journeys } from "../travel/journeys.service.js";
import { TravelController } from "../travel/travel.controller.js";

const { mark } = ReadinessController.prototype;
const { report, note, move: moveIncident, give } = IncidentsController.prototype;

/** The route each kind of change has of its own. What that one asks for is asked for here, read off it. */
const ROUTES: Readonly<Record<PhoneChangeKind, object>> = {
  check_mark: mark,
  cue_move: RunOfShowController.prototype.move,
  incident_report: report,
  incident_note: note,
  incident_move: moveIncident,
  incident_give: give,
  task_move: TasksController.prototype.move,
  arrival_mark: TravelController.prototype.arrived,
};

type Taker<Kind extends PhoneChangeKind> = (
  who: { readonly principal: Principal; readonly access: Access },
  change: PhoneChangeOf<Kind>,
) => Promise<unknown>;
type Takers = { readonly [Kind in PhoneChangeKind]: Taker<Kind> };

/**
 * Makes a change from a phone's list the way its page would (D-413): with the permission of its own route and by the same
 * service, which holds it to where the record stood on the phone in place of the version.
 */
@Injectable()
export class PhoneChangeTakers {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly marks: CheckMarks,
    private readonly cues: CueMoves,
    private readonly incidents: Incidents,
    private readonly moves: IncidentMoves,
    private readonly tasks: TaskStatusService,
    private readonly journeys: Journeys,
  ) {}

  async take<Kind extends PhoneChangeKind>(
    principal: Principal,
    change: PhoneChangeOf<Kind> & { readonly kind: Kind },
  ): Promise<void> {
    await this.assertSwitchedOn(change.kind);
    const access = this.accessTo(principal, change.kind, change.projectId);
    const taker: Taker<Kind> = this.takers[change.kind];
    await taker({ principal, access }, change);
  }

  /** Puts the words of a move that clashed among the incident's lines: what somebody wrote is never lost. */
  async keepWords(principal: Principal, change: PhoneChange): Promise<void> {
    if (change.kind !== "incident_move" || change.body.text === null) return;
    const { id, projectId, recordId, happenedAt, body } = change;
    const access = this.accessTo(principal, "incident_note", projectId);
    const line = { text: body.text ?? "", happenedAt, id };
    await this.incidents.note(principal, access, { projectId, incidentId: recordId }, line);
  }

  private readonly takers: Takers = {
    check_mark: ({ principal, access }, { projectId, recordId, seen, happenedAt, body }) =>
      this.marks.mark(
        principal,
        access,
        { projectId, checkId: recordId },
        { ...body, seen, happenedAt },
      ),
    cue_move: ({ principal, access }, { projectId, recordId, seen, happenedAt, body }) =>
      this.cues.move(
        principal,
        access,
        { projectId, cueId: recordId },
        { ...body, seen, happenedAt },
      ),
    incident_report: ({ principal, access }, { id, projectId, happenedAt, body }) =>
      this.incidents.report(principal, access, projectId, { ...body, happenedAt, id }),
    incident_note: ({ principal, access }, { id, projectId, recordId, happenedAt, body }) => {
      const at = { projectId, incidentId: recordId };
      return this.incidents.note(principal, access, at, { ...body, happenedAt, id });
    },
    incident_move: ({ principal, access }, { projectId, recordId, seen, happenedAt, body }) => {
      const at = { projectId, incidentId: recordId };
      return this.moves.move(principal, access, at, { ...body, seen, happenedAt });
    },
    incident_give: ({ principal, access }, { projectId, recordId, seen, happenedAt, body }) => {
      const at = { projectId, incidentId: recordId };
      return this.moves.give(principal, access, at, { ...body, seen, happenedAt });
    },
    task_move: ({ principal }, { projectId, recordId, seen, happenedAt, body }) =>
      this.tasks.move(principal, recordId, { ...body, made: { projectId, seen, happenedAt } }),
    arrival_mark: ({ principal, access }, { projectId, recordId, happenedAt, body }) => {
      const at = { projectId, journeyId: recordId };
      return this.journeys.arrive(principal, access, at, { ...body, happenedAt });
    },
  };

  /** Guests have a switch of their own, and their arrivals go with it. */
  private async assertSwitchedOn(kind: PhoneChangeKind): Promise<void> {
    if (kind !== "arrival_mark") return;
    if (!isGuestListOn(await this.config.getFresh("feature.flags"))) throw errors.notFound();
  }

  private accessTo(principal: Principal, kind: PhoneChangeKind, projectId: string): Access {
    const requirement = this.requirementOf(kind);
    const at = requirement.projectParam ? projectId : undefined;
    const caller = toPolicyPrincipal(principal);
    const access = accessTo(caller, requirement, at);
    if (!access) throw refusalFor(caller, requirement.key, at);
    return access;
  }

  /** The permission of a kind's own route; it can't be asked for without one. */
  requirementOf(kind: PhoneChangeKind): PermissionRequirement {
    const route = ROUTES[kind];
    const found: PermissionRequirement | undefined =
      typeof route === "function" ? this.reflector.get(PERMISSION, route) : undefined;
    if (!found) throw errors.internal(`The route of ${kind} asks for no permission`);
    return found;
  }
}
