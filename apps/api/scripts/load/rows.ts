import type { Client } from "pg";
import { z } from "zod";

/* How the load tests write what they need, straight into their own database. */

/** Writes rows of one table, each with the columns the first of them has. */
export async function writeRows(
  db: Client,
  table: string,
  rows: readonly Record<string, unknown>[],
): Promise<void> {
  const columns = Object.keys(rows[0] ?? {})
    .map((column) => db.escapeIdentifier(column))
    .join(", ");
  const name = db.escapeIdentifier(table);
  await db.query(
    `insert into ${name} (${columns}, updated_at)
     select ${columns}, now() from jsonb_populate_recordset(null::${name}, $1::jsonb)`,
    [JSON.stringify(rows)],
  );
}

const idsSchema = z.array(z.object({ id: z.uuid() }));

/** The ids a query finds, in its order. */
export const idsIn = async (
  db: Client,
  sql: string,
  given: readonly unknown[] = [],
): Promise<string[]> => idsSchema.parse((await db.query(sql, [...given])).rows).map(({ id }) => id);

const countSchema = z.array(z.object({ count: z.int() })).length(1);

/** The number a query counts: `select count(*)::int as count …`. */
export const countIn = async (
  db: Client,
  sql: string,
  given: readonly unknown[] = [],
): Promise<number> => countSchema.parse((await db.query(sql, [...given])).rows)[0]?.count ?? 0;
