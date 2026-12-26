import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { ConfigModule } from "../admin/config/config.module.js";
import { NotificationModule } from "../admin/notification/notification.module.js";
import { CrmModule } from "../crm/crm.module.js";
import { GuestDataModule } from "../guest-data/guest-data.module.js";
import { IdentityDocumentsModule } from "../identity-documents/identity-documents.module.js";
import { RetentionErasures } from "./retention-erasures.service.js";
import { RetentionJob } from "./retention-job.service.js";
import { keptForATimeProvider } from "./retention-kinds.js";
import { RetentionController } from "./retention.controller.js";
import { RetentionRepository } from "./retention.repository.js";
import { RetentionService } from "./retention.service.js";

/**
 * Module S — what was kept long enough (phase 3 slice 7d, D-395). It owns `retention_proposals` and no other table: each
 * module that keeps something for a time says what is due and takes it off, by a `KeptForATime` of its own
 * (`common/kept-for-a-time.ts`), and this one proposes it, asks a Super Admin and has it carried out.
 */
@Module({
  imports: [
    PolicyModule,
    ConfigModule,
    NotificationModule,
    CrmModule,
    GuestDataModule,
    IdentityDocumentsModule,
  ],
  controllers: [RetentionController],
  providers: [
    RetentionRepository,
    RetentionErasures,
    RetentionService,
    RetentionJob,
    keptForATimeProvider,
  ],
})
export class RetentionModule {}
