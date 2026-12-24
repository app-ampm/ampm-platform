import { Injectable } from "@nestjs/common";
import { errors, type ClientInvitationDetail, type ClientInvitationList } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { forTheFamily } from "../shown-versions/shown-version.view.js";
import { toClientInvitation, toClientInvitationItem, toShown } from "./client-invitations.view.js";
import { VERSION } from "./invitation-keys.js";
import type { InvitationAt } from "./invitation-writes.service.js";
import { InvitationsRepository } from "./invitations.repository.js";

/**
 * The invitations a family was shown (CP-30, AC-09.7, D-338): every version of each that AMPM did not take back, with
 * its words, its pictures and what they said. Everyone on the wedding reads them; those AMPM lets approve for it
 * answer, through the approval that comes with the version. One they were shown nothing of, or that was put away, is
 * the 404 of one that is not there, and so is another family's wedding. A demo prospect has none (permission-matrix
 * §6): the sample wedding's page says nothing of them.
 */
@Injectable()
export class ClientInvitations {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly invitations: InvitationsRepository,
    private readonly pictures: RecordPictures,
    private readonly approvals: ClientApprovalsService,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientInvitationList> {
    await this.requireFamily(principal, projectId);
    const rows = await this.invitations.shown(projectId);
    const shown = rows.map(toShown).filter((invitation) => invitation !== null);
    const versionIds = shown.map(({ current }) => current.fields.id);
    const covers = await this.pictures.shown(VERSION, versionIds, "client", { isFirst: true });
    const items = shown
      .map((invitation) => toClientInvitationItem(invitation, covers))
      .filter((item) => item !== null);
    return { items: forTheFamily(items) };
  }

  async get(
    principal: Principal,
    { projectId, invitationId: id }: InvitationAt,
  ): Promise<ClientInvitationDetail> {
    await this.requireFamily(principal, projectId);
    const row = await this.invitations.find({ id, projectId, clientVisible: true });
    const shown = row && toShown(row);
    if (!shown) throw errors.notFound();
    const versionIds = shown.versions.map(({ fields }) => fields.id);
    const [pictures, approval] = await Promise.all([
      this.pictures.shown(VERSION, versionIds, "client"),
      this.approvals.about(principal, shown.current.row.approvalId),
    ]);
    return toClientInvitation(shown, pictures, approval);
  }

  private async requireFamily(principal: Principal, projectId: string): Promise<void> {
    if (principal.type !== "client") throw errors.notFound();
    await this.weddings.requireOwn(principal, projectId);
  }
}
