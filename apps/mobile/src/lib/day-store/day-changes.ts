import { z } from "zod";

import type { DecidedChange, KeptChange } from "@ampm/api-client";
import { phoneChange, type PhoneChange } from "@ampm/core";

import type { SqlDatabase } from "./day-file.types";
import { bodiesOf } from "./day-tables";

const kept = z.looseObject({ id: z.string() });
const row = z.object({
  body: z.string(),
  name: z.string().nullable(),
  message: z.string().nullable(),
});

/** One change as it is kept, and AMPM's words once it wasn't taken. */
export interface StoredChange extends Pick<KeptChange, "id" | "change" | "name"> {
  readonly message: string | null;
}

/** What somebody did on this phone that AMPM hasn't decided yet, or didn't take, as rows of the day's file (D-413). */
export class DayChanges {
  constructor(private readonly db: SqlDatabase) {}

  /** Writes one down, with the name of what it is of. */
  add(ownerId: string, change: PhoneChange, name: string | null): Promise<void> {
    const sql = "INSERT INTO changes (id, owner_id, body, name) VALUES (?, ?, ?, ?)";
    return this.db.run(sql, [change.id, ownerId, JSON.stringify(change), name]);
  }

  /** All that somebody has still to hear of, the oldest first. */
  async all(ownerId: string): Promise<readonly StoredChange[]> {
    const sql = "SELECT body, name, message FROM changes WHERE owner_id = ? ORDER BY made";
    const rows = z.array(row).parse(await this.db.all(sql, [ownerId]));
    return rows.map(({ body, name, message }) => {
      const data: unknown = JSON.parse(body);
      const change = phoneChange.safeParse(data).data ?? null;
      return { id: kept.parse(data).id, change, name, message };
    });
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

  /** Lets go of those that weren't taken, once their maker has read why; one that still waits stays. */
  seen(ownerId: string, ids: readonly string[]): Promise<void> {
    const sql = `DELETE FROM changes WHERE owner_id = ? AND message IS NOT NULL
      AND id IN (SELECT value FROM json_each(?))`;
    return this.db.run(sql, [ownerId, JSON.stringify(ids)]);
  }

  /**
   * Of what wasn't taken, keeps AMPM's words and its name alone where its wedding isn't kept any more: a report has the
   * names and numbers of people on it.
   */
  keepWordsOnly(projectIds: readonly string[]): Promise<void> {
    const sql = `UPDATE changes SET body = json_object('id', id) WHERE message IS NOT NULL
      AND json_extract(body, '$.projectId') NOT IN (SELECT value FROM json_each(?))`;
    return this.db.run(sql, [JSON.stringify(projectIds)]);
  }

  /** How many wait to be sent, whoever made them. */
  async unsent(): Promise<number> {
    const rows = await this.db.all("SELECT count(*) AS n FROM changes WHERE message IS NULL");
    return z.array(z.object({ n: z.number() })).parse(rows)[0]?.n ?? 0;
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
