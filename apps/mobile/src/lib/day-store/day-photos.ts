import { z } from "zod";

import type { PhonePhoto } from "@ampm/api-client";

import type { SqlDatabase } from "./day-file.types";

/** A phone holds this many at most: each is a megabyte or two of its owner's room. */
export const MAX_PHOTOS_HELD = 30;

const about = z.object({
  id: z.string(),
  projectId: z.string(),
  incidentId: z.string(),
  takenAt: z.string(),
  name: z.string().nullable(),
  message: z.string().nullable(),
});
const ABOUT =
  "id, project_id AS projectId, incident_id AS incidentId, taken_at AS takenAt, name, message";

/** One without its picture, and AMPM's words once it wasn't taken. */
export type StoredPhoto = z.infer<typeof about>;

const whole = about
  .omit({ name: true, message: true })
  .extend({ madeBy: z.string(), base64: z.string() });

/** The photos taken on this phone that AMPM hasn't got yet, or won't have, as rows of the day's file (D-416). */
export class DayPhotos {
  constructor(private readonly db: SqlDatabase) {}

  add({ id, madeBy, projectId, incidentId, takenAt, base64 }: PhonePhoto, name: string | null) {
    const sql = `INSERT INTO photos (id, owner_id, project_id, incident_id, taken_at, name, body)
      VALUES (?, ?, ?, ?, ?, ?, ?)`;
    return this.db.run(sql, [id, madeBy, projectId, incidentId, takenAt, name, base64]);
  }

  /** All that somebody has still to hear of, the oldest first, without the pictures. */
  async all(ownerId: string): Promise<readonly StoredPhoto[]> {
    const sql = `SELECT ${ABOUT} FROM photos WHERE owner_id = ? ORDER BY made`;
    return z.array(about).parse(await this.db.all(sql, [ownerId]));
  }

  /** The oldest that waits, but for these; not one of an incident that is still on its way to AMPM itself. */
  async next(ownerId: string, passedOver: readonly string[]): Promise<PhonePhoto | null> {
    const sql = `SELECT ${ABOUT}, owner_id AS madeBy, body AS base64 FROM photos
      WHERE owner_id = ? AND message IS NULL
        AND id NOT IN (SELECT value FROM json_each(?))
        AND incident_id NOT IN (SELECT id FROM changes WHERE message IS NULL)
      ORDER BY made LIMIT 1`;
    const rows = await this.db.all(sql, [ownerId, JSON.stringify(passedOver)]);
    return z.array(whole).parse(rows)[0] ?? null;
  }

  /** Takes one that AMPM has off the phone; one it won't have goes too, but for its words, until they are read. */
  decided(id: string, refusal: string | null): Promise<void> {
    if (refusal === null) return this.db.run("DELETE FROM photos WHERE id = ?", [id]);
    return this.db.run("UPDATE photos SET message = ?, body = NULL WHERE id = ?", [refusal, id]);
  }

  /** Lets go of those that weren't taken, once their maker has read why. */
  seen(ownerId: string, ids: readonly string[]): Promise<void> {
    const sql = `DELETE FROM photos WHERE owner_id = ? AND message IS NOT NULL
      AND id IN (SELECT value FROM json_each(?))`;
    return this.db.run(sql, [ownerId, JSON.stringify(ids)]);
  }

  /** How many wait to be sent, whoever took them. */
  async unsent(): Promise<number> {
    const rows = await this.db.all("SELECT count(*) AS n FROM photos WHERE message IS NULL");
    return z.array(z.object({ n: z.number() })).parse(rows)[0]?.n ?? 0;
  }

  async hasAny(): Promise<boolean> {
    return (await this.db.all("SELECT 1 FROM photos LIMIT 1")).length > 0;
  }

  /** Lets go of everybody's but this person's. */
  keepOnlyOf(ownerId: string): Promise<void> {
    return this.db.run("DELETE FROM photos WHERE owner_id <> ?", [ownerId]);
  }
}
