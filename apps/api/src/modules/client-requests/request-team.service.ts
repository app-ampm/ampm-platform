import { Injectable } from "@nestjs/common";
import { errors, type ClientRequestPeople } from "@ampm/core";
import type { RequestFacts } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingHands } from "../projects/wedding-hands.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { peopleOf, type RequestRow } from "./client-requests.repository.js";

const REQUESTS = "creative.client_requests";

const targetOf = ({ projectId, isAboutHotel }: RequestFacts) => ({
  projectId,
  subjects: isAboutHotel ? (["hotel"] as const) : [],
});

/** Which of AMPM's people reach a family's request: its wedding's team, and those whose role reaches it anywhere. */
@Injectable()
export class RequestTeam {
  constructor(
    private readonly records: WeddingRecords,
    private readonly hands: WeddingHands,
    private readonly principals: PrincipalService,
  ) {}

  /** Whom this person may give a request to: anyone who could answer it but whoever has it now. */
  async choices(principal: Principal, row: RequestRow): Promise<ClientRequestPeople["items"]> {
    const target = targetOf(peopleOf(row));
    const people = await this.hands.choices(principal, `${REQUESTS}.update`, target);
    return people.filter(({ id }) => id !== row.assignedUserId);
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
