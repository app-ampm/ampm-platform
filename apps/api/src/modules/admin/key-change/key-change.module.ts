import { Module } from "@nestjs/common";

import { IdentityModule } from "../../../identity/identity.module.js";
import { KeyChangeService } from "./key-change.service.js";

/** Follows a change of the encryption key (D-480). */
@Module({
  imports: [IdentityModule],
  providers: [KeyChangeService],
  exports: [KeyChangeService],
})
export class KeyChangeModule {}
