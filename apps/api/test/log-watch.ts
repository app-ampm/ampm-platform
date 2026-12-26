import { Client } from "pg";
import { afterAll, afterEach, expect } from "vitest";
import { z } from "zod";

/*
 * Nothing the server writes to its log says who anybody is (AC-27.5): after every e2e test, what it logged is looked
 * through for addresses, numbers, sign-ins and the full names that are in the database by then.
 */

/** Ids and times are full of digits, and say nothing of anybody. */
const HARMLESS =
  /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d)/gi;

const PRIVATE: readonly (readonly [string, RegExp])[] = [
  ["an email address", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/],
  ["a phone number", /\+\d{8,15}\b|(?<![\w.])[6-9]\d{9}\b/],
  ["a sign-in", /\beyJ[\w-]{10,}|\bBearer\s+\S/],
];

const NAMES = `
  select name from users union select name from leads union select name from family_groups
  union select first_name || ' ' || last_name from guests union select name from account_contacts
  union select name from hotel_contacts union select contact_name from vendors
  union select driver_name from vehicles union select full_name from hotel_info_request_people
  union select assigned_name from incidents`;
/** A single word may be anything; a first and a last name together are somebody. */
const FULL_NAME = /^\S{2,} \S{2,}/;
const namesSchema = z.array(z.object({ name: z.string().nullable() }));

const logged: string[] = [];

/** Keeps the server's own lines instead of printing them; errors are printed as before. */
function listen(): void {
  for (const method of ["log", "warn", "error"] as const) {
    const print = console[method].bind(console);
    console[method] = (...said: unknown[]) => {
      const [line] = said;
      const isServers = typeof line === "string" && line.startsWith('{"level":"');
      if (isServers) logged.push(line);
      if (!isServers || method === "error") print(...said);
    };
  }
}

/** What a line gives away, in words; null for one that gives nothing away. */
export function givenAwayBy(line: string, names: readonly string[]): string | null {
  const text = line.replace(HARMLESS, "");
  const what = PRIVATE.find(([, shape]) => shape.test(text))?.[0];
  if (what !== undefined) return what;
  return names.some((name) => text.includes(name)) ? "somebody's name" : null;
}

/**
 * Watches the log of one test file, from its first test to its last.
 *
 *   watchLogs(process.env["DATABASE_URL"]);
 */
export function watchLogs(connectionString: string): void {
  listen();
  let db: Client | undefined;
  const namesNow = async (): Promise<string[]> => {
    if (!db) {
      db = new Client({ connectionString });
      await db.connect();
    }
    const { rows } = await db.query(NAMES);
    return namesSchema
      .parse(rows)
      .flatMap(({ name }) => (name && FULL_NAME.test(name) ? [name] : []));
  };
  afterEach(async () => {
    const lines = logged.splice(0);
    if (lines.length === 0) return;
    const names = await namesNow();
    const faults = lines.flatMap((line) => {
      const what = givenAwayBy(line, names);
      return what === null ? [] : [`${what} in the log: ${line}`];
    });
    expect(faults).toEqual([]);
  });
  afterAll(async () => db?.end());
}
