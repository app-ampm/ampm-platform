import { Controller, Get } from "@nestjs/common";
import type { ServiceTypesResponse } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { CurrentAccess, RequirePermission } from "../../../policy/decorators.js";
import { HOTEL_SERVICES, reachedCategory } from "./agreement-reach.js";
import { ServiceTypesService } from "./service-types.service.js";

/**
 * The service-type catalogue (Module B), read by staff when drafting an agreement so the create form can
 * offer a `serviceTypeId`. Gated on the agreement read permission: SA, SM and FA get every active type, the
 * Hotel team the hotel services its agreements may be for.
 */
@Controller("crm")
export class ServiceTypesController {
  constructor(private readonly serviceTypes: ServiceTypesService) {}

  @Get("service-types")
  @RequirePermission("crm.service_agreements.read", HOTEL_SERVICES)
  list(@CurrentAccess() access: Access): Promise<ServiceTypesResponse> {
    return this.serviceTypes.listActive(reachedCategory(access));
  }
}
