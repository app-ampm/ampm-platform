import type { SqlDatabase } from "./day-file.types";
import { bodiesOf } from "./day-tables";

/** The answers AMPM gave and what the phone knows about them, as rows of the day's file. */
export class DayAnswers {
  constructor(private readonly db: SqlDatabase) {}

  /** The answer kept at an address, with the wedding it is of; undefined where there is none. */
  async at(path: string): Promise<{ readonly data: unknown } | undefined> {
    const [data] = bodiesOf(await this.db.all("SELECT body FROM answers WHERE path = ?", [path]));
    return data === undefined ? undefined : { data };
  }

  /** Every task kept, in full. */
  async tasks(): Promise<readonly unknown[]> {
    return bodiesOf(await this.db.all("SELECT body FROM answers WHERE path GLOB '/tasks/*'"));
  }

  put(path: string, projectId: string | null, data: unknown): Promise<void> {
    const sql = "INSERT OR REPLACE INTO answers (path, project_id, body) VALUES (?, ?, ?)";
    return this.db.run(sql, [path, projectId, JSON.stringify(data)]);
  }

  drop(path: string): Promise<void> {
    return this.db.run("DELETE FROM answers WHERE path = ?", [path]);
  }

  /** Lets go of every wedding but these. */
  keepOnly(projectIds: readonly string[]): Promise<void> {
    const sql = `DELETE FROM answers WHERE project_id IS NOT NULL
      AND project_id NOT IN (SELECT value FROM json_each(?))`;
    return this.db.run(sql, [JSON.stringify(projectIds)]);
  }

  /** Lets go of a wedding's tasks but these. */
  keepOnlyTasks(projectId: string, paths: readonly string[]): Promise<void> {
    const sql = `DELETE FROM answers WHERE project_id = ? AND path GLOB '/tasks/*'
      AND path NOT IN (SELECT value FROM json_each(?))`;
    return this.db.run(sql, [projectId, JSON.stringify(paths)]);
  }

  /** Lets go of a wedding's own parts but these, with the days of the arrivals where the journeys go. */
  keepOnlyParts(projectId: string, paths: readonly string[]): Promise<void> {
    const sql = `DELETE FROM answers WHERE project_id = ? AND path NOT GLOB '/tasks/*'
      AND NOT EXISTS (SELECT 1 FROM json_each(?) AS part
        WHERE answers.path = part.value OR answers.path GLOB part.value || '/arrivals*')`;
    return this.db.run(sql, [projectId, JSON.stringify(paths)]);
  }

  async clear(): Promise<void> {
    await this.db.exec("DELETE FROM answers; DELETE FROM facts;");
  }

  async fact(name: string): Promise<unknown> {
    const rows = await this.db.all("SELECT body FROM facts WHERE name = ?", [name]);
    return bodiesOf(rows)[0];
  }

  putFact(name: string, value: unknown): Promise<void> {
    const sql = "INSERT OR REPLACE INTO facts (name, body) VALUES (?, ?)";
    return this.db.run(sql, [name, JSON.stringify(value)]);
  }
}
