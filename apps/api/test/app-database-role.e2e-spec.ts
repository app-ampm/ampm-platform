import { randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { startApi } from "./start-api.js";

/** What the running API may do in the database, as the role it signs in with (`ampm_app`; AC-21.2). */
describe("the API's own role in the database (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  /** Does something as the API's role, and leaves nothing of it. */
  async function asTheApi<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const undo = new Error("undone on purpose");
    let result: T | undefined;
    await prisma
      .$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE ampm_app`;
        result = await work(tx);
        throw undo;
      })
      .catch((error: unknown) => {
        if (error !== undo) throw error;
      });
    return result as T;
  }
  const run = (sql: string) => asTheApi((tx) => tx.$executeRawUnsafe(sql));

  it("may read and write every table but two, and use every sequence", async () => {
    const short = await prisma.$queryRaw<{ name: string }[]>`
      SELECT c.relname::text AS name FROM pg_class c
      WHERE c.relnamespace = 'public'::regnamespace AND (
        (c.relkind IN ('r', 'p') AND NOT (
          has_table_privilege('ampm_app', c.oid, 'SELECT') AND has_table_privilege('ampm_app', c.oid, 'INSERT')
          AND has_table_privilege('ampm_app', c.oid, 'UPDATE') AND has_table_privilege('ampm_app', c.oid, 'DELETE')
        ))
        OR (c.relkind = 'S' AND NOT has_sequence_privilege('ampm_app', c.oid, 'USAGE'))
        OR (c.relkind = 'm' AND NOT has_table_privilege('ampm_app', c.oid, 'SELECT'))
      ) ORDER BY 1`;
    const others = short.filter(({ name }) => !/^audit_events(_\d{4}_\d\d|_default)?$/.test(name));
    expect(others).toEqual([{ name: "_prisma_migrations" }]);
  });

  it("may change no month of the history, whichever migration or job made it", async () => {
    const [months] = await prisma.$queryRaw<{ all: number; changeable: number }[]>`
      SELECT count(*)::int AS all, count(*) FILTER (WHERE has_table_privilege('ampm_app', inhrelid, 'UPDATE, DELETE, TRUNCATE'))::int AS changeable
      FROM pg_inherits WHERE inhparent = 'audit_events'::regclass`;
    expect(months?.all).toBeGreaterThan(12);
    expect(months?.changeable).toBe(0);
  });

  it.each([
    "UPDATE audit_events SET entity_type = 'x'",
    "DELETE FROM audit_events",
    "DELETE FROM audit_events_2026_12",
    "TRUNCATE audit_events",
    "ALTER TABLE audit_events DISABLE TRIGGER audit_events_append_only",
    "DROP TABLE audit_events_2026_12",
    "SET LOCAL session_replication_role = replica",
    "TRUNCATE sessions",
    "CREATE TABLE public.of_its_own (id int)",
    "DELETE FROM _prisma_migrations",
    "CREATE ROLE another",
  ])("may not: %s", async (sql) => {
    await expect(run(sql)).rejects.toThrow(/permission denied|must be owner/);
  });

  const EVENT = { action: "update", actorType: "user", entityType: "e2e" } as const;

  it("adds to the history", async () => {
    const data = { ...EVENT, entityId: randomUUID() };
    const added = await asTheApi((tx) => tx.auditEvent.create({ data }));
    expect(added.entityId).toBe(data.entityId);
  });

  it("makes a month’s partition, which it may add to and not change", async () => {
    const answer = await asTheApi(async (tx) => {
      const made = await tx.$queryRaw<{ outcome: string }[]>`
        SELECT outcome FROM add_month_partition('audit_events', '2035-02-01')`;
      const again = await tx.$queryRaw<{ outcome: string }[]>`
        SELECT outcome FROM add_month_partition('audit_events', '2035-02-01')`;
      const [may] = await tx.$queryRaw<{ adds: boolean; changes: boolean; takes: boolean }[]>`
        SELECT has_table_privilege('ampm_app', 'audit_events_2035_02', 'INSERT') AS adds,
          has_table_privilege('ampm_app', 'audit_events_2035_02', 'UPDATE') AS changes,
          has_table_privilege('ampm_app', 'audit_events_2035_02', 'DELETE') AS takes`;
      return [made[0]?.outcome, again[0]?.outcome, may];
    });
    expect(answer).toEqual(["created", "exists", { adds: true, changes: false, takes: false }]);
  });

  it.each(["users', '2035-02-01", "audit_events', '2035-02-02"])(
    "makes no partition of ('%s')",
    async (given) => {
      const sql = `SELECT * FROM add_month_partition('${given}')`;
      await expect(asTheApi((tx) => tx.$queryRawUnsafe(sql))).rejects.toThrow(/no such/);
    },
  );

  it("reads the hotels’ search view afresh", async () => {
    await expect(run("SELECT refresh_hotel_search()")).resolves.toBeDefined();
  });

  it("takes a person’s id off their events when the person goes, which the database does itself", async () => {
    const actorUserId = await asTheApi(async (tx) => {
      const email = `goes-${randomUUID()}@example.com`;
      const { id } = await tx.user.create({ data: { userType: "staff", name: "Goes", email } });
      const event = { ...EVENT, entityId: id, actorUserId: id };
      const added = await tx.auditEvent.create({ data: event });
      await tx.user.delete({ where: { id } });
      const where = { id: added.id, entityId: id };
      return (await tx.auditEvent.findFirstOrThrow({ where })).actorUserId;
    });
    expect(actorUserId).toBeNull();
  });
});
