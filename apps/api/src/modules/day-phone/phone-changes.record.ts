import { Injectable } from "@nestjs/common";

import { GuestRecord, type Held, type WeddingErasure } from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

/** What was sent is still there: nobody has looked at it yet. */
const WAITS = { request: { not: Prisma.AnyNull } } as const satisfies Prisma.PhoneChangeWhereInput;

/**
 * What phones sent of a wedding that wasn't taken (D-448): `phone_changes`. Its words go once somebody has looked at it;
 * those nobody looked at go with the wedding's last guests, whom they may name.
 */
@Injectable()
export class PhoneChangesRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  /** It hangs on a record, and never on a guest. */
  held(): Promise<Held> {
    return Promise.resolve({ parts: [] });
  }

  erase(): Promise<void> {
    return Promise.resolve();
  }

  override async leftIn(projectId?: string): Promise<readonly string[]> {
    const rows = await this.prisma.phoneChange.findMany({
      where: { ...WAITS, ...(projectId === undefined ? {} : { projectId }) },
      distinct: ["projectId"],
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  override async eraseLeft(
    { projectId, by, at }: WeddingErasure,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.phoneChange.updateMany({
      where: { ...WAITS, projectId },
      data: { request: Prisma.DbNull, lookedAt: at, lookedBy: by },
    });
    return count;
  }
}
