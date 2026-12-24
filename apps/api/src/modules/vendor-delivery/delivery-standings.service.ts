import { Injectable } from "@nestjs/common";
import { isDeliverableLate } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { VendorDeliverablesRepository } from "./vendor-deliverables.repository.js";

/** How much of what a vendor brings to a wedding has come. */
export interface DeliveryStanding {
  readonly total: number;
  readonly accepted: number;
  /** Past its day, and not here. */
  readonly late: number;
}

export const NOTHING_TO_BRING: DeliveryStanding = { total: 0, accepted: 0, late: 0 };

/**
 * How much of what some vendors bring has come, for the report on them (TW-83, D-342). One that brings nothing yet is
 * not in the answer.
 */
@Injectable()
export class DeliveryStandings {
  constructor(private readonly deliverables: VendorDeliverablesRepository) {}

  async on(
    optionIds: readonly string[],
    now: Date,
  ): Promise<ReadonlyMap<string, DeliveryStanding>> {
    const standings = new Map<string, DeliveryStanding>();
    for (const row of await this.deliverables.standing(optionIds)) {
      const { total, accepted, late } = standings.get(row.vendorAssignmentId) ?? NOTHING_TO_BRING;
      const dueDate = row.dueDate && isoDay(row.dueDate);
      standings.set(row.vendorAssignmentId, {
        total: total + 1,
        accepted: accepted + (row.status === "accepted" ? 1 : 0),
        late: late + (isDeliverableLate({ status: row.status, dueDate }, now) ? 1 : 0),
      });
    }
    return standings;
  }
}
