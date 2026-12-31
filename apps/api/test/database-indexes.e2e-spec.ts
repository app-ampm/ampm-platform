import { randomUUID } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { PrismaService } from "../src/db/prisma.service.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { OwnNotificationsRepository } from "../src/modules/admin/notification/own-notifications.repository.js";
import { GuestHeadcountRepository } from "../src/modules/guests/guest-headcount.repository.js";
import { GuestListRepository } from "../src/modules/guests/guest-list.repository.js";

/**
 * The indexes that keep AMPM quick as its lists grow (D-459), against the migrated test database. It is too small for
 * PostgreSQL to need one, so the plans are asked for with reading whole tables made dear.
 */
describe("Indexes (e2e)", () => {
  const connectionString = process.env["DATABASE_URL"]?.replace(/\?.*$/, "");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log: [{ emit: "event", level: "query" }],
  });
  const database = new pg.Client({ connectionString });
  let asked: { query: string; params: string }[] = [];

  beforeAll(async () => {
    prisma.$on("query", (event) => asked.push(event));
    await database.connect();
    await database.query("SET enable_seqscan = off");
  });
  afterAll(async () => {
    await database.end();
    await prisma.$disconnect();
  });

  /** The names of the indexes the first statement of a read is answered from. */
  async function indexesOf(read: (client: PrismaService) => Promise<unknown>): Promise<string[]> {
    asked = [];
    await read(prisma as unknown as PrismaService);
    const [first] = asked;
    if (!first) throw new Error("nothing was read");
    const text = `EXPLAIN (FORMAT JSON) ${first.query}`;
    const { rows } = await database.query(text, JSON.parse(first.params) as unknown[]);
    return [...JSON.stringify(rows).matchAll(/"Index Name":"([^"]+)"/g)].map(
      ([, name = ""]) => name,
    );
  }

  it("every column that points to another table has one that starts with it", async () => {
    const { rows } = await database.query<{ missing: string }>(`
      SELECT c.conrelid::regclass || ': ' || c.conname AS missing
      FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid AND NOT t.relispartition
      WHERE c.contype = 'f' AND NOT EXISTS (
        SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.conrelid AND i.indpred IS NULL
          AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey)`);
    expect(rows.map(({ missing }) => missing)).toEqual([]);
  });

  it("every table that hangs on a wedding has one that starts with the wedding", async () => {
    const { rows } = await database.query<{ missing: string }>(`
      SELECT t.relname AS missing
      FROM pg_class t JOIN pg_attribute a ON a.attrelid = t.oid AND a.attname = 'project_id'
      WHERE t.relkind IN ('r', 'p') AND NOT t.relispartition
        AND t.relnamespace = current_schema()::regnamespace
        AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = t.oid AND i.indkey[0] = a.attnum)`);
    expect(rows.map(({ missing }) => missing)).toEqual([]);
  });

  it.each<[string, (client: PrismaService) => Promise<unknown>, RegExp]>([
    [
      "a wedding's headcount",
      (client) => new GuestHeadcountRepository(client).answers([randomUUID()]),
      /^guest_function_attendance_project_id_idx$/,
    ],
    [
      "somebody's unread notices",
      (client) => new OwnNotificationsRepository(client).countUnread(randomUUID()),
      /^notifications_\w+_recipient_id_channel_status_idx$/,
    ],
  ])("answers %s from its own index", async (_, read, index) => {
    expect(await indexesOf(read)).toContainEqual(expect.stringMatching(index));
  });

  it("counts the people of the households on a page, and of no other", async () => {
    const guests = new GuestListRepository(prisma as unknown as PrismaService);
    asked = [];
    const page = { limit: 2, sort: "name" } as const;
    const { rows } = await guests.list({ deletedAt: null }, null, page);
    expect(rows).toHaveLength(2);
    const counts = asked.filter(({ query }) => query.includes("COUNT("));
    expect(counts).toHaveLength(1);
    const households = [...new Set(rows.map(({ household }) => household.id))];
    const { params, query } = counts[0] ?? { params: "[]", query: "" };
    expect(JSON.parse(params)).toEqual(expect.arrayContaining(households));
    expect(query).toMatch(/"family_group_id" (IN|=)/);
    for (const { household, householdGuests } of rows) {
      const where = { familyGroupId: household.id, deletedAt: null };
      expect(householdGuests).toBe(await prisma.guest.count({ where }));
    }
  });
});
