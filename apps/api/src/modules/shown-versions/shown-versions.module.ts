import { Module } from "@nestjs/common";

import { PolicyModule } from "../../policy/policy.module.js";
import { ApprovalsModule } from "../approvals/approvals.module.js";
import { MediaModule } from "../media/media.module.js";
import { VersionSharing } from "./version-sharing.service.js";

/**
 * What a design (module I) and an invitation (module J) have in common: versions a family is shown one by one, with
 * their pictures and one answer each (D-338). It owns no table: each module keeps its own versions and passes them in.
 */
@Module({
  imports: [PolicyModule, MediaModule, ApprovalsModule],
  providers: [VersionSharing],
  exports: [VersionSharing],
})
export class ShownVersionsModule {}
