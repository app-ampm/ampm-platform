import { Injectable } from "@nestjs/common";
import { errors, type WeddingTeam, type WeddingTeamOptionList } from "@ampm/core";
import { mayBeGivenIdentity, roleFromKey } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalService } from "../../policy/principal.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { LEAD_KEY } from "./wedding-checks.service.js";
import { WeddingNotices } from "./wedding-notices.js";
import { WeddingProjectsRepository, type WeddingRow } from "./wedding-projects.repository.js";
import { WeddingTeamRepository, type TeamMemberRow } from "./wedding-team.repository.js";

/** Whoever may open a wedding may be put on one. */
const OPEN_KEY = "projects.wedding_projects.read";

/** Whether their role opens identity documents once they are let. */
const mayBeGiven = ({ roleKeys }: TeamMemberRow): boolean =>
  mayBeGivenIdentity(roleKeys.flatMap((key) => roleFromKey(key) ?? []));

/**
 * AMPM's people on a wedding (TW-33, D-309). A role that works on its own weddings only reaches one by
 * being on its team, and every request reads that afresh, so whoever is taken off is answered 404 on their
 * next one (AC-06.5); one whose role opens every wedding still sees it. Who runs the wedding is changed on the wedding itself, never here.
 */
@Injectable()
export class WeddingTeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingProjectsRepository,
    private readonly team: WeddingTeamRepository,
    private readonly principals: PrincipalService,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingTeam> {
    await this.require(principal, access, projectId);
    return this.view(projectId);
  }

  /** The staff who could join: those who may open a wedding and are not on this one. */
  async options(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingTeamOptionList> {
    await this.require(principal, access, projectId);
    const [members, staff] = await Promise.all([
      this.team.members(projectId),
      this.principals.staffHoldingAnywhere(OPEN_KEY),
    ]);
    const on = new Set(members.map(({ id }) => id));
    const free = await this.team.staff(staff.map(({ id }) => id).filter((id) => !on.has(id)));
    return { items: free.map((person) => ({ ...person, roleNames: [...person.roleNames] })) };
  }

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    userId: string,
  ): Promise<WeddingTeam> {
    const wedding = await this.require(principal, access, projectId);
    if (wedding.status === "closed") throw errors.conflict("This wedding is closed");
    const [candidate] = await this.principals.staffHoldingAnywhere(OPEN_KEY, [userId]);
    if (!candidate) {
      throw errors.validation([{ path: "userId", message: "Choose someone at AMPM" }]);
    }
    const members = await this.team.members(projectId);
    if (members.some(({ id }) => id === userId)) {
      throw errors.conflict(`${candidate.name} is on this team already`);
    }
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      const place = { userId, projectRole: "staff" } as const;
      const entityId = await this.team.join({ projectId, ...place, actorId }, tx);
      await this.audit.record(
        { action: "create", entityType: "project_member", entityId, projectId, after: place },
        tx,
      );
    });
    await this.notices.joinedTeam(projectId, userId, actorId);
    return this.view(projectId);
  }

  async remove(
    principal: Principal,
    access: Access,
    projectId: string,
    userId: string,
  ): Promise<WeddingTeam> {
    await this.require(principal, access, projectId);
    const member = (await this.team.members(projectId)).find(({ id }) => id === userId);
    if (!member) throw errors.notFound();
    const runsIt = `${member.name} runs this wedding. Give it to someone else first.`;
    if (member.isLead) throw errors.conflict(runsIt);
    await this.prisma.$transaction(async (tx) => {
      // Made the lead, or taken off, since it was read.
      if (!(await this.team.leave(member.membershipId, staffId(principal), tx))) {
        throw errors.conflict("This team changed meanwhile; reload it");
      }
      await this.audit.record(
        {
          action: "delete",
          entityType: "project_member",
          entityId: member.membershipId,
          projectId,
          before: { userId, projectRole: "staff" },
        },
        tx,
      );
    });
    return this.view(projectId);
  }

  /** Lets one of the team open the guests' identity documents on this wedding, or no longer (P-5, D-392). */
  async letOpenIdentity(
    principal: Principal,
    access: Access,
    { projectId, userId }: { readonly projectId: string; readonly userId: string },
    isAllowed: boolean,
  ): Promise<WeddingTeam> {
    await this.require(principal, access, projectId);
    const member = (await this.team.members(projectId)).find(({ id }) => id === userId);
    if (!member) throw errors.notFound();
    if (isAllowed && !mayBeGiven(member)) {
      throw errors.conflict(`${member.name}’s role doesn’t work with identity documents`);
    }
    if (member.canReadIdentity === isAllowed) return this.view(projectId);
    await this.prisma.$transaction(async (tx) => {
      const next = { canReadIdentity: isAllowed, actorId: staffId(principal) };
      if (!(await this.team.letReadIdentity(member.membershipId, next, tx))) {
        throw errors.conflict("This team changed meanwhile; reload it");
      }
      const of = { entityType: "project_member", entityId: member.membershipId, projectId };
      const before = { userId, canReadIdentity: !isAllowed };
      const after = { userId, canReadIdentity: isAllowed };
      await this.audit.record({ action: "update", ...of, before, after }, tx);
    });
    return this.view(projectId);
  }

  private async view(projectId: string): Promise<WeddingTeam> {
    const members = await this.team.members(projectId);
    const ids = members.map(({ id }) => id);
    const [leads, everywhere] = await Promise.all([
      this.principals.staffHoldingAnywhere(LEAD_KEY, ids),
      this.principals.staffHolding(OPEN_KEY, ids),
    ]);
    const canLead = new Set(leads.map(({ id }) => id));
    const seesEvery = new Set(everywhere.map(({ id }) => id));
    return {
      items: members.map((member) => ({
        userId: member.id,
        name: member.name,
        isLead: member.isLead,
        roleNames: [...member.roleNames],
        canLead: canLead.has(member.id),
        seesEveryWedding: seesEvery.has(member.id),
        mayBeGivenIdentity: mayBeGiven(member),
        readsIdentity: mayBeGiven(member) && member.canReadIdentity,
      })),
    };
  }

  private async require(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingRow> {
    const wedding = await this.weddings.find(principal, access.scope, projectId);
    if (!wedding) throw errors.notFound();
    return wedding;
  }
}
