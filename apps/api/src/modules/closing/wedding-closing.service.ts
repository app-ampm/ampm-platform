import { Injectable } from "@nestjs/common";
import { endOfReading, type WeddingProjectStaffView, type WeddingReopenRequest } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingArchives } from "../projects/wedding-archives.service.js";
import { standingAt, WeddingStatusService } from "../projects/wedding-status.service.js";
import { ArchivingsRepository } from "./archivings.repository.js";
import { ClosingItemRecord } from "./closing-item-record.service.js";
import { ClosingLists } from "./closing-list.service.js";

/** What a wedding that is not closed keeps of that: nothing. */
const NOT_CLOSED = {
  closedAt: null,
  clientAccessUntil: null,
  archivedAt: null,
  archivedBy: null,
} as const;

/**
 * Closes a wedding once its list is settled (AC-15.5, matrix §7, D-427), and opens it again. Nothing of it is deleted: its
 * family reads all of it to the end of the window, and AMPM is asked later what to let go.
 */
@Injectable()
export class WeddingClosing {
  constructor(
    private readonly status: WeddingStatusService,
    private readonly lists: ClosingLists,
    private readonly archives: WeddingArchives,
    private readonly archivings: ArchivingsRepository,
    private readonly items: ClosingItemRecord,
  ) {}

  async close(principal: Principal, access: Access, id: string): Promise<WeddingProjectStaffView> {
    const closedAt = new Date();
    const readUntil = await this.lists.readUntil(closedAt);
    const window = { closedAt, clientAccessUntil: endOfReading(readUntil) };
    return this.status.move(principal, access, id, ({ status }) => ({
      to: { ...standingAt("closed"), ...window },
      refusal:
        status === "closed" ? "This wedding is closed already" : "Start closing this wedding first",
      check: (tx) => this.lists.assertSettled(id, tx),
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
      to: { ...standingAt("closure"), ...NOT_CLOSED },
      refusal: "This wedding isn’t closed",
      forbidden: "Only a Super Admin can open a closed wedding again",
      // One that was archived has its family on it again, and what was asked about it is over.
      along: async (actorId, tx) => {
        await this.archives.bringBack(id, actorId, tx);
        await this.archivings.forget(id, tx);
        await this.items.endLeave(id, actorId, tx);
      },
      said: { reason },
      notice: "wedding.reopened",
    }));
  }
}
