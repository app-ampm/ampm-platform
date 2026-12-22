import { Injectable } from "@nestjs/common";
import type { ClientSide } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const REPRESENTATIVE = {
  id: true,
  userId: true,
  clientSide: true,
  invitedAt: true,
  user: { select: { name: true, email: true, phone: true, status: true } },
} as const satisfies Prisma.ProjectMemberSelect;

export type RepresentativeRow = Prisma.ProjectMemberGetPayload<{ select: typeof REPRESENTATIVE }>;

/** Those who represent a family now, invited or in: never one who was taken off. */
const live = { projectRole: "client_representative", deletedAt: null } as const;

/** Who signs in for a wedding's family (`project_members`). Writes are inside the caller's transaction. */
@Injectable()
export class WeddingFamilyRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The wedding's representatives, the bride's side first. */
  list(projectId: string): Promise<RepresentativeRow[]> {
    return this.prisma.projectMember.findMany({
      where: { projectId, ...live, status: { not: "removed" } },
      orderBy: [{ clientSide: "asc" }, { createdAt: "asc" }],
      select: REPRESENTATIVE,
    });
  }

  /** Those of `userIds` who are on some other wedding too. */
  async onAnother(projectId: string, userIds: readonly string[]): Promise<ReadonlySet<string>> {
    const members = await this.prisma.projectMember.findMany({
      where: {
        userId: { in: [...userIds] },
        projectId: { not: projectId },
        ...live,
        status: { not: "removed" },
        project: { deletedAt: null },
      },
      select: { userId: true },
    });
    return new Set(members.map(({ userId }) => userId));
  }

  /**
   * Puts a representative on the wedding, or back on it: `active` for one who signs in already, else
   * `invited` until they do. The two have equal rights, so both see the finance the family is shown and
   * both may approve (Q5). A side that is taken breaks the table's unique index.
   */
  async join(
    member: {
      readonly projectId: string;
      readonly userId: string;
      readonly clientSide: ClientSide;
      readonly status: "invited" | "active";
      readonly actorId: string;
    },
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const { projectId, userId, clientSide, status, actorId } = member;
    const now = new Date();
    const place = {
      projectRole: "client_representative",
      clientSide,
      canViewFinance: true,
      canApprove: true,
      status,
      invitedAt: now,
      acceptedAt: status === "active" ? now : null,
    } as const;
    const { id } = await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: { ...place, deletedAt: null, updatedBy: actorId },
      create: { projectId, userId, ...place, createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async invitedAgain(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.projectMember.update({
      where: { id },
      data: { invitedAt: new Date(), updatedBy: actorId },
    });
  }
}
