import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/** `users.welcomed_at` (D-476): the first time a colleague put their welcome away, and never moved after it. */
@Injectable()
export class WelcomeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async putAway(userId: string, at: Date): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, userType: "staff", welcomedAt: null, deletedAt: null },
      data: { welcomedAt: at },
    });
  }
}
