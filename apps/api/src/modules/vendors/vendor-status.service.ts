import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorStatusChangeRequest,
  type VendorStatusChangeResponse,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { isWorkedWith } from "./vendor-changes.js";
import { VendorStatusRepository, type VendorStanding } from "./vendor-status.repository.js";

const GONE = "One of these vendors is no longer on the list. Look at the list again.";
/** Two hundred vendors and an audit event for each take well under a second; a busy database gets longer. */
const TIMEOUT_MS = 20_000;

/**
 * One status for many vendors (TW-60, AC-23.3, D-329), in one transaction: every one of them changes, or none
 * does. Each vendor that changes has an audit event of its own, and one that stood there already has none.
 */
@Injectable()
export class VendorStatusChanges {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vendors: VendorStatusRepository,
    private readonly audit: AuditService,
  ) {}

  change(
    principal: Principal,
    { vendorIds, status }: VendorStatusChangeRequest,
  ): Promise<VendorStatusChangeResponse> {
    const actorId = staffId(principal);
    return this.prisma.$transaction(
      async (tx) => {
        const standing = await this.vendors.held(vendorIds, tx);
        if (standing.length !== vendorIds.length) throw errors.notFound(GONE);
        const changing = standing.filter((vendor) => vendor.status !== status);
        const isTakenOn = ({ wasTakenOn }: VendorStanding) => isWorkedWith(status) && !wasTakenOn;
        const idsOf = (some: readonly VendorStanding[]) => some.map(({ id }) => id);
        // The day AMPM took a vendor on is written with the status, never after it (a CHECK of the table).
        const now = { status, onboardedAt: new Date() };
        await this.vendors.write(idsOf(changing.filter(isTakenOn)), now, actorId, tx);
        const others = changing.filter((vendor) => !isTakenOn(vendor));
        await this.vendors.write(idsOf(others), { status }, actorId, tx);
        for (const vendor of changing) {
          await this.audit.record(
            {
              action: "update",
              entityType: "vendor",
              entityId: vendor.id,
              before: { status: vendor.status },
              after: { status, together: changing.length },
            },
            tx,
          );
        }
        return { changed: changing.length };
      },
      { timeout: TIMEOUT_MS },
    );
  }
}
