import { Injectable } from "@nestjs/common";
import { errors, vendorFinishFault, type VendorDelivery } from "@ampm/core";
import { canFinishVendor } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { OptionWrites } from "../vendors/options/option-writes.service.js";
import type { OptionAt } from "../vendors/options/vendor-options-reads.service.js";
import { VendorDeliverablesRepository } from "./vendor-deliverables.repository.js";
import { VendorDeliverables } from "./vendor-deliverables.service.js";
import { VendorStanding } from "./vendor-standing.service.js";

/**
 * The end of a vendor's work on a wedding (TW-63, D-335): the Project Manager says it is finished once everything it
 * had to bring is accepted. The wedding's closure looks for it (AC-15.3). There is no way back.
 */
@Injectable()
export class VendorFinishing {
  constructor(
    private readonly writes: OptionWrites,
    private readonly brought: VendorDeliverablesRepository,
    private readonly deliverables: VendorDeliverables,
    private readonly standing: VendorStanding,
  ) {}

  async finish(principal: Principal, access: Access, at: OptionAt): Promise<VendorDelivery> {
    await this.writes.on(principal, access, at, async (held) => {
      const { projectId, option, tx } = held;
      const caller = toPolicyPrincipal(principal);
      if (!canFinishVendor(caller, { projectId, status: "delivering" })) throw errors.forbidden();
      const rows = await this.brought.list(option.id, tx);
      const fault = vendorFinishFault(
        option.status,
        rows.map(({ status }) => status),
      );
      if (fault !== null) throw errors.conflict(fault);
      const by = staffId(principal);
      const finished = { completionConfirmedAt: new Date(), completionConfirmedBy: by };
      await this.standing.move(held, option.status, { status: "completed", ...finished }, by);
    });
    return this.deliverables.read(at);
  }
}
