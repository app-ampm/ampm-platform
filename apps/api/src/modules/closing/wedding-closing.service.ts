import { Injectable } from "@nestjs/common";
import { endOfReading, type WeddingProjectStaffView, type WeddingReopenRequest } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { standingAt, WeddingStatusService } from "../projects/wedding-status.service.js";
import { ClosingLists } from "./closing-list.service.js";

/**
 * Closes a wedding once its list is settled (AC-15.5, matrix §7, D-427), and opens it again. Nothing of it is deleted: its
 * family reads all of it to the end of the window, and AMPM is asked later what to let go.
 */
@Injectable()
export class WeddingClosing {
  constructor(
    private readonly status: WeddingStatusService,
    private readonly lists: ClosingLists,
  ) {}

  async close(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    const closedAt = new Date();
    const readUntil = await this.lists.readUntil(closedAt);
    const window = { closedAt, clientAccessUntil: endOfReading(readUntil) };
    return this.status.move(principal, access, id, ({ status }) => ({
      to: { ...standingAt("closed"), ...window },
      refusal:
        status === "closed" ? "This wedding is closed already" : "Start closing this wedding first",
      check: () => this.lists.assertSettled(id),
      said: { readUntil },
      notice: "wedding.closed",
    }));
  }

  /** For what comes after all, such as a supplier's late bill: a Super Admin's alone, with why. */
  reopen(
    principal: Principal,
    access: Access,
    id: string,
    { reason }: WeddingReopenRequest,
  ): Promise<WeddingProjectStaffView> {
    return this.status.move(principal, access, id, () => ({
      to: { ...standingAt("closure"), closedAt: null, clientAccessUntil: null },
      refusal: "This wedding isn’t closed",
      forbidden: "Only a Super Admin can open a closed wedding again",
      said: { reason },
      notice: "wedding.reopened",
    }));
  }
}
