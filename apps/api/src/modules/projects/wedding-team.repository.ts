import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma, ProjectRole } from "../../generated/prisma/client.js";

type StaffProjectRole = Exclude<ProjectRole, "client_representative">;

/** The people on a wedding who can sign in: AMPM's team, and the family's representatives. */
export interface WeddingPeople {
  readonly team: readonly string[];
  readonly family: readonly string[];
}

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

  /** Puts a staff member on the wedding's team in this role, or gives them it if they are on it already. */
  async join(
    member: { projectId: string; userId: string; projectRole: StaffProjectRole; actorId: string },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const { projectId, userId, projectRole, actorId } = member;
    const active = { projectRole, status: "active", acceptedAt: new Date() } as const;
    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: { ...active, deletedAt: null, updatedBy: actorId },
      create: { projectId, userId, ...active, createdBy: actorId },
    });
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
