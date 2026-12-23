import { Injectable } from "@nestjs/common";

import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { LargeChanges } from "../changes/large-changes.service.js";
import type { WeddingFunctionRow } from "./wedding-functions.repository.js";
import { venueNamed } from "./wedding-functions.view.js";

/** One edit of a function: how it stood, how it stands, and whose edit it was. */
interface Moved {
  readonly projectId: string;
  readonly before: WeddingFunctionRow;
  readonly after: WeddingFunctionRow;
  readonly actorId: string;
}

/**
 * A function on another day, or in another place, is a large change of its wedding (R18, D-327): what was
 * arranged for it is looked at again. Another time on the same day is not one.
 */
@Injectable()
export class FunctionMoves {
  constructor(private readonly changes: LargeChanges) {}

  async note(
    { projectId, before, after, actorId: changedByUserId }: Moved,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const moved = { projectId, changedByUserId };
    const named = { id: after.id, name: after.name };
    const [from, to] = [isoDay(before.functionDate), isoDay(after.functionDate)];
    if (from !== to) {
      const facts = { kind: "function_date", function: named, before: from, after: to } as const;
      await this.changes.note({ ...moved, facts }, tx);
    }
    const places = { before: venueNamed(before), after: venueNamed(after) };
    const facts = { kind: "function_venue", function: named, ...places } as const;
    await this.changes.notePlace({ ...moved, facts }, tx);
  }

  announce(projectId: string): Promise<void> {
    return this.changes.announce(projectId);
  }
}
