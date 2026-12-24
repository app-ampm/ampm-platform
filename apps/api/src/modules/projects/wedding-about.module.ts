import { Module } from "@nestjs/common";

import { WeddingAbout } from "./wedding-about.service.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";

/**
 * A leaf module exposing {@link WeddingAbout}: which wedding a new record is about. Hotels, hotel consultancy
 * and the service agreements ask it as they write one (D-347), and ProjectsModule stands on all three, so
 * they cannot import that one. It depends only on the @Global PrismaService and ConfigService, as
 * EnquiryLookupModule does for the same reason.
 */
@Module({
  providers: [WeddingAbout, WeddingProjectsRepository],
  exports: [WeddingAbout],
})
export class WeddingAboutModule {}
