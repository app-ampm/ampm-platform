import { Injectable } from "@nestjs/common";
import { can, type PolicyTarget } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "./wedding-records.service.js";

/** Who is on a wedding's team is itself something not everyone reads (permission-matrix §5.5). */
const READ_TEAM = "projects.project_members_staff.read";

/** Somebody a piece of a wedding's work can be given to. */
export interface WeddingHand {
  readonly id: string;
  readonly name: string;
  readonly isOnTeam: boolean;
}

/** Whom a piece of a wedding's work can be given to: a family's request (D-321), a guest who needs help (D-370). */
@Injectable()
export class WeddingHands {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  /**
   * Everybody whose grant of `key` reaches the work, the wedding's team first. One who may not read the team is
   * offered whoever runs the wedding, and none of the others on it.
   *
   * @example
   * const people = await this.hands.choices(principal, "guests.guest_support_requests.update", { projectId });
   */
  async choices(
    principal: Principal,
    key: string,
    target: PolicyTarget & { readonly projectId: string },
  ): Promise<readonly WeddingHand[]> {
    const { projectId } = target;
    const seats = await this.records.teamsOf([projectId]);
    const caller = toPolicyPrincipal(principal);
    const readsTeam = can(caller, READ_TEAM, { projectId });
    const team = seats.map(({ id }) => id);
    const able = await this.principals.staffReaching(key, target, team);
    const seatOf = new Map(seats.map((seat) => [seat.id, seat]));
    const isNamed = (id: string): boolean => {
      const seat = seatOf.get(id);
      return seat === undefined || readsTeam || seat.isLead || id === caller.userId;
    };
    const people = able
      .filter(({ id }) => isNamed(id))
      .map(({ id, name }) => ({ id, name, isOnTeam: seatOf.has(id) }));
    return [...people.filter(({ isOnTeam }) => isOnTeam), ...people.filter((p) => !p.isOnTeam)];
  }
}
