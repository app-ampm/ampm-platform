import { z } from "zod";

import type { DecidedChange } from "@ampm/api-client";
import { phoneChange, type PhoneChange } from "@ampm/core";

import type { SqlDatabase } from "./day-file.types";
import { bodiesOf } from "./day-tables";

const kept = z.looseObject({ id: z.string() });

/** What somebody did on this phone that AMPM hasn't decided yet, or didn't take, as rows of the day's file (D-413). */
export class DayChanges {
  constructor(private readonly db: SqlDatabase) {}

  add(ownerId: string, change: PhoneChange): Promise<void> {
    const sql = "INSERT INTO changes (id, owner_id, body) VALUES (?, ?, ?)";
    return this.db.run(sql, [change.id, ownerId, JSON.stringify(change)]);
  }

  /** What waits to be sent, the oldest first; and of it what this version of the app can read. */
  async waiting(ownerId: string) {
    const sql = "SELECT body FROM changes WHERE owner_id = ? AND message IS NULL ORDER BY made";
    const toSend = z.array(kept).parse(bodiesOf(await this.db.all(sql, [ownerId])));
    const changes = toSend.flatMap((each) => phoneChange.safeParse(each).data ?? []);
    return { toSend, changes };
  }

  /** One that was taken goes, and one its maker was told of; any other stays with AMPM's words until it is read. */
  decided({ id, outcome, message, isTold }: DecidedChange): Promise<void> {
    if (outcome === "applied" || isTold) {
      return this.db.run("DELETE FROM changes WHERE id = ?", [id]);
    }
    return this.db.run("UPDATE changes SET message = ? WHERE id = ?", [message ?? "", id]);
  }

  /** Whether anything is left that somebody has still to hear of. */
  async hasAny(): Promise<boolean> {
    return (await this.db.all("SELECT 1 FROM changes LIMIT 1")).length > 0;
  }

  /** Lets go of everybody's but this person's. */
  keepOnlyOf(ownerId: string): Promise<void> {
    return this.db.run("DELETE FROM changes WHERE owner_id <> ?", [ownerId]);
  }
}
