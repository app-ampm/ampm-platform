import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import type { VendorOptionRow } from "./vendor-options.repository.js";

/** AMPM's own choice among the vendors of a wedding (`vendor_assignments.is_pick`, D-332). */
@Injectable()
export class VendorPicksRepository {
  /** Takes the pick off whichever vendor has it for this work of this function, before another gets it. */
  async clear(
    {
      projectId,
      categoryId,
      functionId,
    }: Pick<VendorOptionRow, "projectId" | "categoryId" | "functionId">,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendorAssignment.updateMany({
      where: { projectId, categoryId, functionId, isPick: true },
      data: { isPick: false, updatedBy: actorId },
    });
  }
}
