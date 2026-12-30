import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

/** How many rows one statement removes: a second's work at most, so nobody waits behind it. */
const AT_A_TIME = 5_000;

/** Removes what is old from the tables that only ever grow; which day that is, is the service's rule. */
@Injectable()
export class OldRowsRepository {
  constructor(private readonly prisma: PrismaService) {}

  jobRuns(before: Date): Promise<number> {
    return this.remove(Prisma.sql`job_runs`, Prisma.sql`created_at < ${before}`);
  }

  /**
   * What the mail and WhatsApp providers reported, with the payloads. An address one of them stopped AMPM writing to
   * stays on that list (ON DELETE SET NULL). What Razorpay said of a payment stays: where it matched none of AMPM's, its
   * event is all that AMPM knows of the money.
   */
  webhookEvents(before: Date): Promise<number> {
    const where = Prisma.sql`received_at < ${before} AND provider <> 'razorpay'`;
    return this.remove(Prisma.sql`webhook_events`, where);
  }

  guestSessions(startedBefore: Date): Promise<number> {
    return this.remove(Prisma.sql`guest_sessions`, Prisma.sql`started_at < ${startedBefore}`);
  }

  private async remove(table: Prisma.Sql, where: Prisma.Sql): Promise<number> {
    let removed = 0;
    for (;;) {
      const count = await this.prisma.$executeRaw`
        DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} WHERE ${where} LIMIT ${AT_A_TIME})`;
      removed += count;
      if (count < AT_A_TIME) return removed;
    }
  }
}
