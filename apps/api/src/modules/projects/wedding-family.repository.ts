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

/** One of the client's own people, as the family reads them (CP-21). */
const CONTACT = {
  id: true,
  userId: true,
  name: true,
  relation: true,
  phone: true,
  email: true,
  isDecisionMaker: true,
} as const satisfies Prisma.AccountContactSelect;

export type FamilyContactRow = Prisma.AccountContactGetPayload<{ select: typeof CONTACT }>;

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

  /** The people AMPM has for the wedding's client, in the order they were recorded (the read of D-063). */
  contacts(projectId: string): Promise<FamilyContactRow[]> {
    return this.prisma.accountContact.findMany({
      where: { account: { weddingProjects: { some: { id: projectId } } }, deletedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: CONTACT,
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
      archivedAt: null,
    } as const;
    const { id } = await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: { ...place, deletedAt: null, updatedBy: actorId },
      create: { projectId, userId, ...place, createdBy: actorId },
      select: { id: true },
    });
    return id;
  }

  /** They come off the wedding as it is archived, marked so that they can come back. Answers who. */
  async leaveWithIt(
    projectId: string,
    at: Date,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const members = await tx.projectMember.findMany({
      where: { projectId, ...live, status: { not: "removed" } },
      select: { id: true, userId: true },
    });
    await tx.projectMember.updateMany({
      where: { id: { in: members.map(({ id }) => id) } },
      data: { status: "removed", deletedAt: at, archivedAt: at, updatedBy: actorId },
    });
    return members.map(({ userId }) => userId);
  }

  /** Those who left as it was archived come back; one who never signed in is still invited. */
  async comeBack(projectId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    const left = { projectId, archivedAt: { not: null } };
    const back = { deletedAt: null, archivedAt: null, updatedBy: actorId };
    await tx.projectMember.updateMany({
      where: { ...left, user: { status: "active" } },
      data: { ...back, status: "active" },
    });
    await tx.projectMember.updateMany({ where: left, data: { ...back, status: "invited" } });
  }

  async invitedAgain(id: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.projectMember.update({
      where: { id },
      data: { invitedAt: new Date(), updatedBy: actorId },
    });
  }
}
