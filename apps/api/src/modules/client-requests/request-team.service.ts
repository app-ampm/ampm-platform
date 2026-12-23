import { Injectable } from "@nestjs/common";
import { errors, type ClientRequestPeople } from "@ampm/core";
import { can, type RequestFacts } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { peopleOf, type RequestRow } from "./client-requests.repository.js";

const REQUESTS = "creative.client_requests";
/** Who is on a wedding's team is itself something not everyone reads (permission-matrix §5.5). */
const READ_TEAM = "projects.project_members_staff.read";

const targetOf = ({ projectId, isAboutHotel }: RequestFacts) => ({
  projectId,
  subjects: isAboutHotel ? (["hotel"] as const) : [],
});

/** Which of AMPM's people reach a family's request: its wedding's team, and those whose role reaches it anywhere. */
@Injectable()
export class RequestTeam {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  /**
   * Whom this person may give a request to: anyone who could answer it but whoever has it now, the wedding's team
   * first. One who may not read the team is offered whoever runs the wedding, and none of the others on it.
   */
  async choices(principal: Principal, row: RequestRow): Promise<ClientRequestPeople["items"]> {
    const facts = peopleOf(row);
    const { projectId } = facts;
    const seats = await this.records.teamsOf([projectId]);
    const caller = toPolicyPrincipal(principal);
    const readsTeam = can(caller, READ_TEAM, { projectId });
    const able = await this.principals.staffReaching(
      `${REQUESTS}.update`,
      targetOf(facts),
      seats.map(({ id }) => id),
    );
    const others = able.filter(({ id }) => id !== row.assignedUserId);
    const seatOf = new Map(seats.map((seat) => [seat.id, seat]));
    const isNamed = (id: string): boolean => {
      const seat = seatOf.get(id);
      return seat === undefined || readsTeam || seat.isLead || id === caller.userId;
    };
    const people = others
      .filter(({ id }) => isNamed(id))
      .map(({ id, name }) => ({ id, name, isOnTeam: seatOf.has(id) }));
    return [...people.filter(({ isOnTeam }) => isOnTeam), ...people.filter((p) => !p.isOnTeam)];
  }

  /** Refuses, on its field, somebody this person may not give the request to. */
  async assertChoice(principal: Principal, row: RequestRow, userId: string): Promise<void> {
    const people = await this.choices(principal, row);
    if (people.some(({ id }) => id === userId)) return;
    throw errors.validation([
      { path: "userId", message: "Choose somebody who can open this request" },
    ]);
  }

  /** Of these people, those who can open it with these facts. */
  async openers(facts: RequestFacts, userIds: readonly string[]): Promise<readonly string[]> {
    if (userIds.length === 0) return [];
    const seats = await this.records.teamsOf([facts.projectId]);
    const team = seats.map(({ id }) => id);
    const able = await this.principals.staffReaching(
      `${REQUESTS}.read`,
      targetOf(facts),
      team,
      userIds,
    );
    return able.map(({ id }) => id);
  }

  /** Whoever hears of what nobody has yet: who runs the wedding, or everyone on its team. */
  async runners(facts: RequestFacts): Promise<readonly string[]> {
    const seats = await this.records.teamsOf([facts.projectId]);
    const leads = seats.filter(({ isLead }) => isLead);
    const people = leads.length > 0 ? leads : seats;
    return this.openers(
      facts,
      people.map(({ id }) => id),
    );
  }
}
