import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";

/** What a sign-in on a device was to the account: its first device, one it knew, or a new one. */
export type DeviceSighting = "first" | "known" | "new";

/** The devices an account has signed in on (D-232). Queries only; the notice is the service's. */
@Injectable()
export class UserDevicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records a sign-in on this device: adds it if the account has not used it (an insert that skips a
   * duplicate, so two sign-ins at once add one row), else moves its last-seen time and label on.
   */
  async sight(
    userId: string,
    deviceHash: string,
    label: string,
    now: Date,
  ): Promise<DeviceSighting> {
    const added = await this.prisma.userDevice.createMany({
      data: [{ userId, deviceHash, label, firstSeenAt: now, lastSeenAt: now }],
      skipDuplicates: true,
    });
    if (added.count === 0) {
      await this.prisma.userDevice.update({
        where: { userId_deviceHash: { userId, deviceHash } },
        data: { lastSeenAt: now, label },
      });
      return "known";
    }
    const others = await this.prisma.userDevice.count({
      where: { userId, deviceHash: { not: deviceHash } },
    });
    return others > 0 ? "new" : "first";
  }
}
