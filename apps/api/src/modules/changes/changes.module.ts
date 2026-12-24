import { Module } from "@nestjs/common";

import { LargeChanges } from "./large-changes.service.js";
import { WeddingChangesRepository } from "./wedding-changes.repository.js";

/**
 * Module E — a wedding's large changes (phase 2 slice 3f, D-327): `wedding_changes`, written by whichever module
 * makes one. It imports nothing of theirs and stands under them all; what each change touches, and the tasks that
 * follow, are the change reviews' module. PrismaService, ConfigService and the job queue are @Global.
 */
@Module({
  providers: [WeddingChangesRepository, LargeChanges],
  exports: [WeddingChangesRepository, LargeChanges],
})
export class ChangesModule {}
