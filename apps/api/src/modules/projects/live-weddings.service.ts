import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/**
 * Whether one of AMPM's weddings is live, which is what wedding-day mode asks (T-14, D-431): from its first function until
 * somebody starts closing it, and never a demo's. `deploy/wedding-freeze.sh` asks the database the same.
 */
@Injectable()
export class LiveWeddings {
  constructor(private readonly prisma: PrismaService) {}

  async isAny(): Promise<boolean> {
    const live = await this.prisma.weddingProject.findFirst({
      where: { status: "live", isDemo: false, deletedAt: null },
      select: { id: true },
    });
    return live !== null;
  }
}
