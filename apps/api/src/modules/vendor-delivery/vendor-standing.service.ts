import { Injectable } from "@nestjs/common";
import type { VendorAssignmentStatus } from "@ampm/core";
import { vendorNextStanding } from "@ampm/policy";

import { AuditService } from "../../policy/audit.service.js";
import { VendorContracts } from "../budget/contracts/vendor-contracts.service.js";
import type { HeldOption } from "../vendors/options/option-writes.service.js";
import {
  VendorOptionsRepository,
  type OptionPatch,
} from "../vendors/options/vendor-options.repository.js";
import { VendorDeliverablesRepository } from "./vendor-deliverables.repository.js";

/**
 * Where a chosen vendor stands (permission-matrix §7, D-335). Nobody sets it: a signed contract, and the first thing
 * it brings that is under way, move it on, and the end of its contract moves it back. Each step is audited in the
 * change that caused it, under whoever made that change.
 */
@Injectable()
export class VendorStanding {
  constructor(
    private readonly options: VendorOptionsRepository,
    private readonly deliverables: VendorDeliverablesRepository,
    private readonly contracts: VendorContracts,
    private readonly audit: AuditService,
  ) {}

  /** Moves the vendor to where its contracts and its work leave it, step by step. */
  async follow(held: HeldOption, actorId: string): Promise<void> {
    const { option, tx } = held;
    const brought = await this.deliverables.list(option.id, tx);
    const facts = {
      isSigned: await this.contracts.isSigned(option.id, tx),
      isUnderWay: brought.some(({ status }) => status !== "pending"),
    };
    let status: VendorAssignmentStatus = option.status;
    for (
      let next = vendorNextStanding(status, facts);
      next !== null;
      next = vendorNextStanding(status, facts)
    ) {
      await this.move(held, status, { status: next }, actorId);
      status = next;
    }
  }

  /** One step of where it stands, with its audit. */
  async move(
    { projectId, option, tx }: HeldOption,
    from: VendorAssignmentStatus,
    to: OptionPatch & { readonly status: VendorAssignmentStatus },
    actorId: string,
  ): Promise<void> {
    await this.options.update(option.id, to, actorId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "vendor_assignment",
        entityId: option.id,
        projectId,
        before: { status: from },
        after: { status: to.status },
      },
      tx,
    );
  }
}
