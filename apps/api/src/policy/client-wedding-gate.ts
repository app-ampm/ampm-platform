import { Injectable } from "@nestjs/common";
import { errors, WEDDING_REFUSALS, type EntitlementModule } from "@ampm/core";

import { entitlementGate } from "./entitlement-gate.js";
import { PrincipalRepository } from "./principal.repository.js";
import type { Principal } from "./principal.types.js";
import { weddingAccess } from "./wedding-state.js";

/**
 * Whether a family may still change a record that belongs to a wedding (permission-matrix §3 lines 100 and
 * 101, D-307). Their entitlements say what they may do at all, and a plan of their own keeps a module
 * writable while their wedding is on hold; this holds each wedding's own records to that wedding. A record
 * on no wedding is decided by the entitlements alone.
 *
 * Ask it once the record is known to be theirs to read. The wedding is asked about first: a family with no
 * plan loses the module's writes along with it, and would hear 404 about the page in front of them.
 *
 * @example
 * // 409 while that wedding is on hold; 404 when their own access does not let them write
 * await this.weddingGate.assertWritable(principal, "hotel_assistance", enquiry.projectId);
 */
@Injectable()
export class ClientWeddingGate {
  constructor(private readonly repository: PrincipalRepository) {}

  async assertWritable(
    principal: Principal,
    module: EntitlementModule,
    projectId: string | null,
    now: Date = new Date(),
  ): Promise<void> {
    await this.assertOpen(projectId, now);
    entitlementGate(principal, module, true);
  }

  /**
   * The wedding alone, for what no entitlement opens: accepting an agreement, which is how a client comes
   * by one. 409 while it is on hold or closed; nothing for a record on no wedding.
   */
  async assertOpen(projectId: string | null, now: Date = new Date()): Promise<void> {
    if (projectId === null) return;
    const [wedding] = await this.repository.weddingStates([projectId]);
    if (!wedding) return;
    const access = weddingAccess(wedding, now);
    if (access === "on_hold") throw errors.conflict(WEDDING_REFUSALS.onHold);
    if (access !== "active") throw errors.conflict(WEDDING_REFUSALS.closed);
  }
}
