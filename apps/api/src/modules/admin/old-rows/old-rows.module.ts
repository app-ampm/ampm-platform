import { Module } from "@nestjs/common";

import { OldRowsRepository } from "./old-rows.repository.js";
import { OldRowsService } from "./old-rows.service.js";

/** The nightly clean-up of what the machinery wrote down (D-472). What it needs comes from the global modules. */
@Module({
  providers: [OldRowsRepository, OldRowsService],
  exports: [OldRowsService],
})
export class OldRowsModule {}
