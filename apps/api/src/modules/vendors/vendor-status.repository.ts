import { Injectable } from "@nestjs/common";
import type { VendorStatus } from "@ampm/core";

import { Prisma } from "../../generated/prisma/client.js";

/** Where AMPM stands with a vendor, and whether it has ever worked with it. */
export interface VendorStanding {
  readonly id: string;
  readonly status: VendorStatus;
  readonly wasTakenOn: boolean;
}

/** Many vendors' statuses at once (`vendors`), always inside the caller's transaction. */
@Injectable()
export class VendorStatusRepository {
  /** Those still on the list, held still until the transaction ends, in one order so two changes never cross. */
  held(ids: readonly string[], tx: Prisma.TransactionClient): Promise<VendorStanding[]> {
    return tx.$queryRaw<VendorStanding[]>`
      SELECT id, status::text AS status, onboarded_at IS NOT NULL AS "wasTakenOn" FROM vendors
      WHERE id = ANY(${[...ids]}::uuid[]) AND deleted_at IS NULL AND NOT is_demo ORDER BY id FOR UPDATE`;
  }

  async write(
    ids: readonly string[],
    patch: Pick<Prisma.VendorUpdateManyMutationInput, "status" | "onboardedAt">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendor.updateMany({
      where: { id: { in: [...ids] } },
      data: { ...patch, updatedBy: actorId },
    });
  }
}
