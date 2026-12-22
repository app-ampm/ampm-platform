import { Injectable } from "@nestjs/common";

import type { Prisma, ProjectRole } from "../../generated/prisma/client.js";

type StaffProjectRole = Exclude<ProjectRole, "client_representative">;

/** Writes on a wedding's staff memberships (`project_members`), always inside the caller's transaction. */
@Injectable()
export class WeddingTeamRepository {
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
