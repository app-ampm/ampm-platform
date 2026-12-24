import { Injectable } from "@nestjs/common";
import type { InvitationChannel, InvitationStatus, InvitationType } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { VERSION_SELECT } from "../shown-versions/version.types.js";

const INVITATION_SELECT = {
  id: true,
  projectId: true,
  invitationType: true,
  title: true,
  channels: true,
  status: true,
  clientVisible: true,
  designItemId: true,
  design: {
    select: {
      id: true,
      title: true,
      status: true,
      versions: { where: { status: "approved", deletedAt: null }, select: { id: true } },
    },
  },
  updatedAt: true,
  versions: {
    where: { deletedAt: null },
    orderBy: { versionNumber: "desc" },
    select: {
      ...VERSION_SELECT,
      messageText: true,
      messageTextBride: true,
      messageTextGroom: true,
    },
  },
} as const satisfies Prisma.InvitationSelect;

/** An invitation with every version of it that stands, the newest first. */
export type InvitationRow = Prisma.InvitationGetPayload<{ select: typeof INVITATION_SELECT }>;
export type InvitationVersionRow = InvitationRow["versions"][number];

/** What an invitation says of itself, as it is stored. */
export interface InvitationData {
  readonly title: string;
  readonly invitationType: InvitationType;
  readonly channels: InvitationChannel[];
  readonly designItemId: string | null;
}

/** What its versions make of an invitation. */
interface InvitationPlace {
  readonly status: InvitationStatus;
  readonly clientVisible: boolean;
}

type Tx = Prisma.TransactionClient;

/** Queries on `invitations`. The caller has shown that it reaches the wedding. */
@Injectable()
export class InvitationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every invitation of a wedding, those put away included. */
  list(projectId: string): Promise<InvitationRow[]> {
    return this.prisma.invitation.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      select: INVITATION_SELECT,
    });
  }

  /** Those of a wedding that its family can look at. */
  shown(projectId: string): Promise<InvitationRow[]> {
    return this.prisma.invitation.findMany({
      where: { projectId, clientVisible: true, deletedAt: null },
      orderBy: { id: "asc" },
      select: INVITATION_SELECT,
    });
  }

  find(
    where: { readonly id: string; readonly projectId: string; readonly clientVisible?: true },
    tx: Tx = this.prisma,
  ): Promise<InvitationRow | null> {
    return tx.invitation.findFirst({
      where: { ...where, deletedAt: null },
      select: INVITATION_SELECT,
    });
  }

  /** The invitation a version is of. */
  ofVersion(versionId: string, tx: Tx = this.prisma): Promise<InvitationRow | null> {
    return tx.invitation.findFirst({
      where: { versions: { some: { id: versionId, deletedAt: null } }, deletedAt: null },
      select: INVITATION_SELECT,
    });
  }

  /** The invitations of these versions, by the version, for a list of approvals. */
  named(versionIds: readonly string[]) {
    return this.prisma.invitationVersion.findMany({
      where: { id: { in: [...versionIds] }, deletedAt: null },
      select: { id: true, invitation: { select: { id: true, title: true, status: true } } },
    });
  }

  /** Those of the wedding that are still worked on or stand, and who began each. */
  standing(
    projectId: string,
    tx: Tx,
  ): Promise<{ readonly title: string; readonly createdBy: string | null }[]> {
    return tx.invitation.findMany({
      where: { projectId, status: { not: "closed" }, deletedAt: null },
      orderBy: { id: "asc" },
      select: { title: true, createdBy: true },
    });
  }

  /** Holds an invitation still until the transaction ends. */
  async lock(id: string, tx: Tx): Promise<void> {
    await tx.$queryRaw`SELECT id FROM invitations WHERE id = ${id}::uuid FOR UPDATE`;
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.invitation.count({ where: { projectId, deletedAt: null } });
  }

  async create(projectId: string, data: InvitationData, actorId: string, tx: Tx): Promise<string> {
    const { id } = await tx.invitation.create({
      data: { projectId, ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return id;
  }

  async update(
    id: string,
    patch: Partial<InvitationData & InvitationPlace> & { readonly deletedAt?: Date },
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.invitation.update({
      where: { id },
      data: { ...patch, updatedBy: actorId },
      select: { id: true },
    });
  }
}
