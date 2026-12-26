import { Module } from "@nestjs/common";

import { LiveWeddings } from "./live-weddings.service.js";

/** One question of the projects module's, on its own: those who watch the server need nothing else of it (D-431). */
@Module({ providers: [LiveWeddings], exports: [LiveWeddings] })
export class LiveWeddingsModule {}
