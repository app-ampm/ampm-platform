import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";
import { invitationStanding, isVersionSeen } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { HeldVersions } from "../shown-versions/version.types.js";
import { InvitationsRepository, type InvitationRow } from "./invitations.repository.js";

type Tx = Prisma.TransactionClient;

/** One invitation on one wedding. */
export interface InvitationAt {
  readonly projectId: string;
  readonly invitationId: string;
}

/** One version of it. */
export interface VersionAt extends InvitationAt {
  readonly versionId: string;
}

/** An invitation held still by the transaction that changes it. */
export interface HeldInvitation {
  readonly projectId: string;
  readonly invitation: InvitationRow;
  readonly tx: Tx;
}

const PUT_AWAY = "This invitation was put away. Bring it back first.";

/** Refuses new work on an invitation that was put away. */
export function assertInUse({ status }: Pick<InvitationRow, "status">): void {
  if (status === "closed") throw errors.conflict(PUT_AWAY);
}

/** Its versions, held with it. */
export const versionsOf = ({ projectId, invitation, tx }: HeldInvitation): HeldVersions => ({
  projectId,
  versions: invitation.versions,
  tx,
});

/**
 * What every change of an invitation goes through: the wedding is open and in reach, and it and the invitation are
 * held until the change is saved, in that order, as a family's answer is. Where the invitation then stands is never
 * said by the change: it is read off its versions.
 */
@Injectable()
export class InvitationWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly invitations: InvitationsRepository,
    private readonly audit: AuditService,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    at: InvitationAt,
    change: (held: HeldInvitation) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, at.projectId);
    return this.prisma.$transaction(async (tx) => change(await this.hold(at, tx)));
  }

  /** The same inside a transaction of somebody else's, such as the one that saves the family's answer. */
  async hold({ projectId, invitationId: id }: InvitationAt, tx: Tx): Promise<HeldInvitation> {
    await this.records.hold(projectId, tx);
    await this.invitations.lock(id, tx);
    const invitation = await this.invitations.find({ id, projectId }, tx);
    if (!invitation) throw errors.notFound();
    return { projectId, invitation, tx };
  }

  /** Puts the invitation where its versions now have it, and shows it to the family or not. */
  async stand(
    { projectId, invitation: { id }, tx }: HeldInvitation,
    actorId: string,
  ): Promise<void> {
    const invitation = await this.invitations.find({ id, projectId }, tx);
    if (!invitation) throw errors.notFound();
    const status = invitationStanding(invitation.versions);
    const clientVisible = invitation.versions.some(isVersionSeen);
    await this.invitations.update(id, { status, clientVisible }, actorId, tx);
  }

  /** Every change of an invitation or a version is written down (permission-matrix §9). */
  async record(
    { projectId, tx }: Pick<HeldInvitation, "projectId" | "tx">,
    entityType: "invitation" | "invitation_version",
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType, projectId, maskImages: false, ...event }, tx);
  }
}
