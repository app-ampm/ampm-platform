import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma, ProjectRole } from "../../generated/prisma/client.js";

type StaffProjectRole = Exclude<ProjectRole, "client_representative">;

/** The people on a wedding who can sign in: AMPM's team, and the family's representatives. */
export interface WeddingPeople {
  readonly team: readonly string[];
  readonly family: readonly string[];
}

/** One of AMPM's people on a wedding, by name. */
export interface TeamSeat {
  readonly projectId: string;
  readonly id: string;
  readonly name: string;
  readonly phone: string | null;
  readonly isLead: boolean;
}

/** A member of staff as the wedding's team shows them. */
export interface StaffPerson {
  readonly id: string;
  readonly name: string;
  readonly roleNames: readonly string[];
}

export interface TeamMemberRow extends StaffPerson {
  readonly membershipId: string;
  readonly isLead: boolean;
  /** The keys of the same roles ("creative"), which say what they do whatever AMPM calls the role. */
  readonly roleKeys: readonly string[];
  /** The Super Admin let them open the guests' identity documents here, as far as their role goes (D-392). */
  readonly canReadIdentity: boolean;
}

/** Names alone; a deleted role grants nothing, so it names nobody's work. */
const STAFF_PERSON = {
  id: true,
  name: true,
  roles: {
    where: { role: { deletedAt: null } },
    orderBy: { role: { name: "asc" } },
    select: { role: { select: { name: true, roleKey: true } } },
  },
} as const satisfies Prisma.UserSelect;

const toPerson = ({
  id,
  name,
  roles,
}: Prisma.UserGetPayload<{ select: typeof STAFF_PERSON }>): StaffPerson => ({
  id,
  name,
  roleNames: roles.map(({ role }) => role.name),
});

/** Who is on a wedding (`project_members`). Writes are always inside the caller's transaction. */
@Injectable()
export class WeddingTeamRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Those on the wedding now, less anyone who cannot sign in yet or any more.
   *
   * @example
   * const { team, family } = await this.team.people(projectId);
   */
  async people(projectId: string): Promise<WeddingPeople> {
    const live = { status: "active", deletedAt: null } as const;
    const members = await this.prisma.projectMember.findMany({
      where: { projectId, ...live, user: live },
      select: { userId: true, projectRole: true },
    });
    const ids = (isFamily: boolean) =>
      members
        .filter(({ projectRole }) => (projectRole === "client_representative") === isFamily)
        .map(({ userId }) => userId);
    return { team: ids(false), family: ids(true) };
  }

  /** Those of the family on the wedding now who can sign in, by name. */
  family(projectId: string): Promise<{ id: string; name: string }[]> {
    const live = { status: "active", deletedAt: null } as const;
    const places = { some: { projectId, projectRole: "client_representative", ...live } } as const;
    return this.prisma.user.findMany({
      where: { ...live, memberships: places },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true },
    });
  }

  /** AMPM's people on each of these weddings who can sign in, whoever runs it first, then by name. */
  async seats(projectIds: readonly string[]): Promise<TeamSeat[]> {
    const live = { status: "active", deletedAt: null } as const;
    const members = await this.prisma.projectMember.findMany({
      where: {
        projectId: { in: [...projectIds] },
        projectRole: { not: "client_representative" },
        ...live,
        user: { ...live, userType: "staff" },
      },
      orderBy: [{ user: { name: "asc" } }, { id: "asc" }],
      select: {
        projectId: true,
        projectRole: true,
        user: { select: { id: true, name: true, phone: true } },
      },
    });
    const seats = members.map(({ projectId, projectRole, user }) => ({
      projectId,
      ...user,
      isLead: projectRole === "project_lead",
    }));
    return [...seats.filter(({ isLead }) => isLead), ...seats.filter(({ isLead }) => !isLead)];
  }

  /** AMPM's people on the wedding: whoever runs it first, then the others by name. */
  async members(projectId: string): Promise<TeamMemberRow[]> {
    const members = await this.prisma.projectMember.findMany({
      where: {
        projectId,
        projectRole: { not: "client_representative" },
        status: "active",
        deletedAt: null,
        user: { deletedAt: null },
      },
      orderBy: [{ user: { name: "asc" } }, { id: "asc" }],
      select: {
        id: true,
        projectRole: true,
        canReadIdentity: true,
        user: { select: STAFF_PERSON },
      },
    });
    const rows = members.map(({ id, projectRole, canReadIdentity, user }) => ({
      membershipId: id,
      isLead: projectRole === "project_lead",
      ...toPerson(user),
      roleKeys: user.roles.map(({ role }) => role.roleKey),
      canReadIdentity,
    }));
    return [...rows.filter(({ isLead }) => isLead), ...rows.filter(({ isLead }) => !isLead)];
  }

  /** These members of staff as a picker shows them, by name (the read shortcut of D-063: names alone). */
  async staff(userIds: readonly string[]): Promise<StaffPerson[]> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...userIds] }, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: STAFF_PERSON,
    });
    return users.map(toPerson);
  }

  /** Puts a staff member on the wedding's team in this role, or gives them it if they are on it already. */
  async join(
    member: { projectId: string; userId: string; projectRole: StaffProjectRole; actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { projectId, userId, projectRole, actorId } = member;
    const active = { projectRole, status: "active", acceptedAt: new Date() } as const;
    const { id } = await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: { ...active, deletedAt: null, updatedBy: actorId },
      create: { projectId, userId, ...active, createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  /**
   * Takes someone off the wedding, team or family, unless they run it: their access ends with the row,
   * which every request reads, and whoever comes back later opens no identity document until they are let again. False
   * when there was no such place to end, and nothing is written.
   */
  async leave(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const { count } = await tx.projectMember.updateMany({
      where: { id, projectRole: { not: "project_lead" }, deletedAt: null },
      data: {
        status: "removed",
        deletedAt: new Date(),
        canReadIdentity: false,
        updatedBy: actorId,
      },
    });
    return count === 1;
  }

  /** Lets a member of the team open the guests' identity documents, or no longer (D-392). */
  async letReadIdentity(
    id: string,
    { canReadIdentity, actorId }: { readonly canReadIdentity: boolean; readonly actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.projectMember.updateMany({
      where: { id, status: "active", deletedAt: null },
      data: { canReadIdentity, updatedBy: actorId },
    });
    return count === 1;
  }

  /** Hands the lead over: whoever led it stays on the team as staff, and the new lead joins or moves up. */
  async handOver(
    { projectId, leadUserId, actorId }: { projectId: string; leadUserId: string; actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.projectMember.updateMany({
      where: { projectId, projectRole: "project_lead", userId: { not: leadUserId } },
      data: { projectRole: "staff", updatedBy: actorId },
    });
    await this.join({ projectId, userId: leadUserId, projectRole: "project_lead", actorId }, tx);
  }
}
