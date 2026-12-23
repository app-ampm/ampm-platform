import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { DesignsModule } from "../designs/designs.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ShownVersionsModule } from "../shown-versions/shown-versions.module.js";
import { ClientInvitationsController } from "./client-invitations.controller.js";
import { ClientInvitations } from "./client-invitations.service.js";
import { InvitationApprovalSubject } from "./invitation-approval-subject.js";
import { InvitationNotices } from "./invitation-notices.js";
import { InvitationPicturesController } from "./invitation-pictures.controller.js";
import { InvitationPictures } from "./invitation-pictures.service.js";
import { InvitationSharing } from "./invitation-sharing.service.js";
import { InvitationVersionsController } from "./invitation-versions.controller.js";
import { InvitationVersionsRepository } from "./invitation-versions.repository.js";
import { InvitationVersions } from "./invitation-versions.service.js";
import { InvitationWrites } from "./invitation-writes.service.js";
import { InvitationsController } from "./invitations.controller.js";
import { InvitationsRepository } from "./invitations.repository.js";
import { Invitations } from "./invitations.service.js";

/**
 * Module J — what a wedding's guests will be sent, up to the family's yes (phase 2, D-338), behind the `weddings`
 * feature switch. It owns `invitations` and `invitation_versions`; the pictures are the media module's, the designs
 * they are drawn as module I's, and the family's answer the approvals module's, which this one registers itself with.
 * The guests, who gets an invitation, and sending it come to this module with Phase 3.
 *
 * Only the review of large changes stands on it, to find the invitations one touches.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    MediaModule,
    ProjectsModule,
    ApprovalsModule,
    ShownVersionsModule,
    DesignsModule,
  ],
  controllers: [
    InvitationsController,
    InvitationVersionsController,
    InvitationPicturesController,
    ClientInvitationsController,
  ],
  providers: [
    WeddingsFeatureGuard,
    InvitationsRepository,
    InvitationVersionsRepository,
    InvitationWrites,
    InvitationNotices,
    Invitations,
    InvitationVersions,
    InvitationPictures,
    InvitationSharing,
    ClientInvitations,
    InvitationApprovalSubject,
  ],
  exports: [InvitationsRepository],
})
export class InvitationsModule {}
