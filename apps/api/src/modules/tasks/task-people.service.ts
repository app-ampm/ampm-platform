import { Injectable } from "@nestjs/common";
import { errors, type TaskOptions } from "@ampm/core";
import { can } from "@ampm/policy";

import { PrincipalService } from "../../policy/principal.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { TaskRow } from "./tasks.repository.js";

const READ_TASKS = "tasks.tasks.read";
/** Who is on a wedding's team is itself something not everyone reads (permission-matrix §5.5). */
const READ_TEAM = "projects.project_members_staff.read";

type Choice = TaskOptions["people"][number];

const idsOf = (people: readonly { readonly id: string }[]) => new Set(people.map(({ id }) => id));

/**
 * Who can have a task: someone who could open it. On a wedding that is its team, and those whose role reaches
 * their own tasks anywhere; on none, anyone who works with tasks at all.
 */
@Injectable()
export class TaskPeople {
  constructor(
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
  ) {}

  /**
   * Whom this person may give a task to, a wedding's team first. One who may not read the team is offered
   * whoever runs the wedding, whom they do read, and none of the others on it.
   */
  async choices(principal: Principal, projectId: string | null): Promise<Choice[]> {
    if (projectId === null) {
      const everyone = await this.principals.staffHoldingAnywhere(READ_TASKS);
      return everyone.map(({ id, name }) => ({ id, name, isOnTeam: false }));
    }
    const caller = toPolicyPrincipal(principal);
    const [seats, reaching] = await Promise.all([
      this.records.teamsOf([projectId]),
      this.principals.staffReachingOwn(READ_TASKS),
    ]);
    const holding = idsOf(
      await this.principals.staffHoldingAnywhere(READ_TASKS, [...idsOf(seats)]),
    );
    const readsTeam = can(caller, READ_TEAM, { projectId });
    const team = seats.filter(
      ({ id, isLead }) => holding.has(id) && (readsTeam || isLead || id === caller.userId),
    );
    const onTeam = idsOf(team);
    return [
      ...team.map(({ id, name }) => ({ id, name, isOnTeam: true })),
      ...reaching
        .filter(({ id }) => !onTeam.has(id))
        .map(({ id, name }) => ({ id, name, isOnTeam: false })),
    ];
  }

  /** Refuses, on its field, an owner this person may not give a task to. */
  async assertChoice(
    principal: Principal,
    projectId: string | null,
    ownerUserId: string,
  ): Promise<void> {
    const people = await this.choices(principal, projectId);
    if (people.some(({ id }) => id === ownerUserId)) return;
    const message =
      projectId === null
        ? "Choose someone who works at AMPM"
        : "Choose someone who is on this wedding";
    throw errors.validation([{ path: "ownerUserId", message }]);
  }

  /** Of these people, those who can open a task on this wedding, or on none. */
  async openers(
    projectId: string | null,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    if (userIds.length === 0) return new Set();
    if (projectId === null) {
      return idsOf(await this.principals.staffHoldingAnywhere(READ_TASKS, userIds));
    }
    const [seats, reaching] = await Promise.all([
      this.records.teamsOf([projectId]),
      this.principals.staffReachingOwn(READ_TASKS, userIds),
    ]);
    const able = new Set([...idsOf(seats), ...idsOf(reaching)]);
    return new Set(userIds.filter((id) => able.has(id)));
  }

  /**
   * The open tasks among these whose owner can't open them any more, by id: they left the wedding, or AMPM,
   * and nobody else has taken it on.
   */
  async unattended(rows: readonly TaskRow[]): Promise<ReadonlySet<string>> {
    const open = rows.filter(({ closedAt }) => closedAt === null);
    const byWedding = new Map<string | null, TaskRow[]>();
    for (const row of open) {
      byWedding.set(row.projectId, [...(byWedding.get(row.projectId) ?? []), row]);
    }
    if (open.length === 0) return new Set();
    const ownerIds = [...new Set(open.map(({ ownerUserId }) => ownerUserId))];
    const weddingIds = [...byWedding.keys()].filter((id) => id !== null);
    const [seats, reaching, holding] = await Promise.all([
      weddingIds.length > 0 ? this.records.teamsOf(weddingIds) : [],
      this.principals.staffReachingOwn(READ_TASKS, ownerIds),
      byWedding.has(null) ? this.principals.staffHoldingAnywhere(READ_TASKS, ownerIds) : [],
    ]);
    const taken = new Set(seats.map(({ projectId, id }) => `${projectId} ${id}`));
    const anywhere = idsOf(reaching);
    const onNone = idsOf(holding);
    const isAttended = ({ projectId, ownerUserId }: TaskRow): boolean =>
      anywhere.has(ownerUserId) ||
      (projectId === null ? onNone.has(ownerUserId) : taken.has(`${projectId} ${ownerUserId}`));
    return new Set(open.filter((row) => !isAttended(row)).map(({ id }) => id));
  }
}
