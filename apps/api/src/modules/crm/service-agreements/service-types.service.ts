import { Injectable } from "@nestjs/common";
import type { ServiceTypesResponse } from "@ampm/core";

import type { ServiceCategory } from "../../../generated/prisma/client.js";
import { ServiceTypesRepository } from "./service-types.repository.js";
import { toServiceTypeView } from "./service-types.view.js";

/**
 * Service types (Module B, data-model §4): the fixed v1 catalogue an agreement's `serviceTypeId` points
 * at. Reference data a Super-Admin may extend later; staff read it to draft an agreement.
 */
@Injectable()
export class ServiceTypesService {
  constructor(private readonly serviceTypes: ServiceTypesRepository) {}

  /** Every active type, or one category's: the hotel services, for a grant limited to them. */
  async listActive(category: ServiceCategory | null = null): Promise<ServiceTypesResponse> {
    const rows = await this.serviceTypes.listActive(category);
    return { items: rows.map(toServiceTypeView) };
  }
}
