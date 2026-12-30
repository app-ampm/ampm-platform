import { Module } from "@nestjs/common";

import { NotificationModule } from "../notification/notification.module.js";
import { BackupCheckRepository } from "./backup-check.repository.js";
import { BackupCheckService } from "./backup-check.service.js";

/** The worker's look at the nightly backups (D-451). */
@Module({
  imports: [NotificationModule],
  providers: [BackupCheckRepository, BackupCheckService],
})
export class BackupCheckModule {}
