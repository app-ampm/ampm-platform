import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_WEDDING_INVITATIONS,
  type InvitationCreateRequest,
  type InvitationDetail,
  type InvitationList,
  type InvitationUpdateRequest,
  type RecordRemoved,
} from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DesignsRepository } from "../designs/designs.repository.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { forTheTeam } from "../shown-versions/team-version.view.js";
import { picturesOf, VERSION } from "./invitation-keys.js";
import { assertInUse, InvitationWrites, type InvitationAt } from "./invitation-writes.service.js";
import { InvitationsRepository, type InvitationData } from "./invitations.repository.js";
import { asSent, toInvitation, toInvitationItem } from "./invitations.view.js";

const toData = ({ title, type, channels, designId }: InvitationCreateRequest): InvitationData => ({
  title,
  invitationType: type,
  channels,
  designItemId: designId,
});

/**
 * What a wedding's guests will be sent (TW-41, AC-09.7, D-338): what each invitation is, how it goes out, and the
 * design it is drawn as. Where one stands is its versions' to say (`InvitationWrites.stand`), and they are
 * `InvitationVersions`. Who gets one is Phase 3's.
 */
@Injectable()
export class Invitations {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly invitations: InvitationsRepository,
    private readonly designs: DesignsRepository,
    private readonly pictures: RecordPictures,
    private readonly writes: InvitationWrites,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<InvitationList> {
    await this.records.require(principal, access, projectId);
    const rows = forTheTeam(
      await this.invitations.list(projectId),
      ({ status }) => status === "closed",
    );
    const shown = rows.flatMap(({ versions }) => currentVersionOf(versions)?.id ?? []);
    const covers = await this.pictures.covers(VERSION, shown);
    return { items: rows.map((row) => toInvitationItem(row, covers)) };
  }

  async one(principal: Principal, access: Access, at: InvitationAt): Promise<InvitationDetail> {
    await this.records.require(principal, access, at.projectId);
    return this.detail(at);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: InvitationCreateRequest,
  ): Promise<InvitationDetail> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const invitationId = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.invitations.count(projectId, tx)) >= MAX_WEDDING_INVITATIONS) {
        throw errors.conflict(`A wedding keeps ${MAX_WEDDING_INVITATIONS} invitations at most`);
      }
      await this.assertDesign(projectId, request.designId, tx);
      const id = await this.invitations.create(projectId, toData(request), actorId, tx);
      await this.writes.record({ projectId, tx }, "invitation", {
        action: "create",
        entityId: id,
        after: request,
      });
      return id;
    });
    return this.detail({ projectId, invitationId });
  }

  async update(
    principal: Principal,
    access: Access,
    at: InvitationAt,
    request: InvitationUpdateRequest,
  ): Promise<InvitationDetail> {
    await this.writes.on(principal, access, at, async (held) => {
      const { invitation, projectId, tx } = held;
      assertInUse(invitation);
      const before = asSent(invitation);
      const after = { ...before, ...request };
      if (after.designId !== before.designId)
        await this.assertDesign(projectId, after.designId, tx);
      await this.invitations.update(invitation.id, toData(after), staffId(principal), tx);
      const event = { action: "update", entityId: invitation.id, before, after } as const;
      await this.writes.record(held, "invitation", event);
    });
    return this.detail(at);
  }

  /** Takes off an invitation the family was never shown. One they saw is put away instead, and kept. */
  async remove(principal: Principal, access: Access, at: InvitationAt): Promise<RecordRemoved> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { invitation, tx } = held;
      if (invitation.versions.some(({ status }) => status !== "draft")) {
        throw errors.conflict("The family was shown this invitation. Put it away instead.");
      }
      for (const { id } of invitation.versions) {
        await this.pictures.removeAll(picturesOf(id), actorId, tx);
      }
      await this.invitations.update(invitation.id, { deletedAt: new Date() }, actorId, tx);
      await this.writes.record(held, "invitation", {
        action: "delete",
        entityId: invitation.id,
        before: asSent(invitation),
      });
    });
    return { id: at.invitationId };
  }

  /** The invitation with every version of it; the caller has shown that it reaches the wedding. */
  async detail({ projectId, invitationId: id }: InvitationAt): Promise<InvitationDetail> {
    const row = await this.invitations.find({ id, projectId });
    if (!row) throw errors.notFound();
    const versionIds = row.versions.map((version) => version.id);
    return toInvitation(row, await this.pictures.list(VERSION, versionIds));
  }

  /** One of the wedding's own designs that is still in use. */
  private async assertDesign(
    projectId: string,
    designId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (designId === null) return;
    const design = await this.designs.find({ id: designId, projectId }, tx);
    const refuse = (message: string) => errors.validation([{ path: "designId", message }]);
    if (!design) throw refuse("Choose one of this wedding’s designs");
    if (design.status === "archived") throw refuse("This design was put away. Choose another");
  }
}
