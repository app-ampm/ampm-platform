import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { CommentsModule } from "../comments/comments.module.js";
import { FunctionsModule } from "../functions/functions.module.js";
import { MediaModule } from "../media/media.module.js";
import { ProjectsModule } from "../projects/projects.module.js";
import { ShownVersionsModule } from "../shown-versions/shown-versions.module.js";
import { ClientDesignsController } from "./client-designs.controller.js";
import { ClientDesigns } from "./client-designs.service.js";
import { DesignApprovalSubject } from "./design-approval-subject.js";
import { DesignConversationsController } from "./design-conversations.controller.js";
import { DesignConversations } from "./design-conversations.service.js";
import { DesignNotes } from "./design-notes.service.js";
import { DesignNotices } from "./design-notices.js";
import { DesignOwners } from "./design-owners.service.js";
import { DesignPicturesController } from "./design-pictures.controller.js";
import { DesignPictures } from "./design-pictures.service.js";
import { DesignSharing } from "./design-sharing.service.js";
import { DesignVersionsController } from "./design-versions.controller.js";
import { DesignVersionsRepository } from "./design-versions.repository.js";
import { DesignVersions } from "./design-versions.service.js";
import { DesignWrites } from "./design-writes.service.js";
import { DesignsController } from "./designs.controller.js";
import { DesignsRepository } from "./designs.repository.js";
import { Designs } from "./designs.service.js";

/**
 * Module I — what AMPM designs for a wedding, version by version (phase 2, D-336), behind the `weddings` feature
 * switch; the family's side of them since D-337. It owns `design_items` and `design_versions`; the pictures are the
 * media module's, the notes and comments the comments module's, and the family's answer the approvals module's, which
 * this one registers itself with.
 *
 * Only the review of large changes stands on it, to find the designs one touches.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    CommentsModule,
    MediaModule,
    ProjectsModule,
    FunctionsModule,
    ApprovalsModule,
    ShownVersionsModule,
  ],
  controllers: [
    DesignsController,
    DesignVersionsController,
    DesignPicturesController,
    DesignConversationsController,
    ClientDesignsController,
  ],
  providers: [
    WeddingsFeatureGuard,
    DesignsRepository,
    DesignVersionsRepository,
    DesignWrites,
    DesignOwners,
    DesignNotices,
    Designs,
    DesignVersions,
    DesignPictures,
    DesignSharing,
    DesignNotes,
    DesignConversations,
    ClientDesigns,
    DesignApprovalSubject,
  ],
  exports: [DesignsRepository],
})
export class DesignsModule {}
