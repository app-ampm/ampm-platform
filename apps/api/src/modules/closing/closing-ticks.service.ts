import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClosingItemParam,
  type ClosingList,
  type ClosingTickRequest,
} from "@ampm/core";

import { assertAsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ClosingItemRecord } from "./closing-item-record.service.js";
import { ClosingLists } from "./closing-list.service.js";
import { NO_EXCEPTION } from "./closing-list.view.js";

const NOT_TICKED = { status: "pending", completedBy: null, completedAt: null } as const;

/** Ticks of the closing list (D-427): one can only be set while the wedding's records agree (AC-15.1 to AC-15.4). */
@Injectable()
export class ClosingTicks {
  constructor(
    private readonly record: ClosingItemRecord,
    private readonly lists: ClosingLists,
  ) {}

  async tick(
    principal: Principal,
    access: Access,
    at: ClosingItemParam,
    { isTicked, version }: ClosingTickRequest,
  ): Promise<ClosingList> {
    await this.record.require(principal, access, at);
    if (isTicked) await this.assertNothingOpen(at);
    await this.record.write(principal, at, (row) => {
      // Said twice, the first stands, with whoever said it.
      if ((row.status === "done") === isTicked) return null;
      assertAsSeen(row, { version });
      const ticked = { status: "done", completedBy: staffId(principal), completedAt: new Date() };
      return {
        // Nobody needs leave for what is settled.
        patch: isTicked ? { ...NO_EXCEPTION, ...ticked, status: "done" } : NOT_TICKED,
        action: "update",
        before: { isTicked: !isTicked },
        after: { isTicked },
      };
    });
    return this.lists.read(principal, access, at.projectId);
  }

  private async assertNothingOpen({ projectId, key }: ClosingItemParam): Promise<void> {
    const open = await this.lists.openOf(projectId, key);
    if (open !== null) throw errors.conflict(open);
  }
}
