import { z } from "zod";

import type { SqlDatabase } from "./day-file.types";

/** What each version of the app added to the file, in order; `user_version` says how many of them it has. */
const VERSIONS: readonly string[] = [
  `CREATE TABLE answers (path TEXT PRIMARY KEY NOT NULL, project_id TEXT, body TEXT NOT NULL);
   CREATE INDEX answers_of_project ON answers (project_id);
   CREATE TABLE facts (name TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL);`,
  // In the order they were made, with the name of what each is of; `message` is there once AMPM didn't take one, until
  // its maker has read it.
  `CREATE TABLE changes (made INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
     owner_id TEXT NOT NULL, body TEXT NOT NULL, name TEXT, message TEXT);`,
  // Photos beside them, each a JPEG in base64 until AMPM has it or won't have it (D-416).
  `CREATE TABLE photos (made INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE,
     owner_id TEXT NOT NULL, project_id TEXT NOT NULL, incident_id TEXT NOT NULL,
     taken_at TEXT NOT NULL, name TEXT, body TEXT, message TEXT);`,
];

const versionRow = z.object({ user_version: z.number() });

/** Brings a file that an older version of the app made, or a new one, up to what this one reads. */
export async function bringUpToDate(db: SqlDatabase): Promise<void> {
  const [row] = await db.all("PRAGMA user_version");
  const has = versionRow.parse(row).user_version;
  for (const [index, sql] of VERSIONS.entries()) {
    if (index < has) continue;
    await db.exec(`BEGIN; ${sql} PRAGMA user_version = ${index + 1}; COMMIT;`);
  }
}

const bodyRow = z.object({ body: z.string() });

/** What the `body` of each row says. */
export const bodiesOf = (rows: readonly unknown[]): readonly unknown[] =>
  z
    .array(bodyRow)
    .parse(rows)
    .map(({ body }): unknown => JSON.parse(body));
