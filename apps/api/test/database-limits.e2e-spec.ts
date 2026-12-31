import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { databasePool } from "../src/db/database-pool.js";
import { databaseRefusal } from "../src/db/database-refusal.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { startApi, type TestApi } from "./start-api.js";

const LIMITS = ["statement_timeout", "lock_timeout", "idle_in_transaction_session_timeout"];
const DATABASE_URL = process.env["DATABASE_URL"] ?? "";

const kept = (prisma: PrismaClient) =>
  Promise.all(
    LIMITS.map(async (name) => {
      const [row] = await prisma.$queryRaw<{ value: string }[]>`
        SELECT current_setting(${name}) AS value`;
      return row?.value;
    }),
  );

/** How long one statement, one lock and one connection may take (D-455). */
describe("the limits of the database (e2e)", () => {
  let api: TestApi;
  let prisma: PrismaService;
  const clients: PrismaClient[] = [];

  beforeAll(async () => {
    api = await startApi();
    prisma = api.app.get(PrismaService);
  });
  afterAll(async () => {
    await Promise.all(clients.map((client) => client.$disconnect()));
    await api.app.close();
  });

  /** A process of its own, with shorter limits so that a test needn't wait for the real ones. */
  function another(isWorker: boolean, shorter: Partial<ReturnType<typeof databasePool>> = {}) {
    const pool = databasePool({ DATABASE_URL, JOB_WORKER: isWorker });
    const client = new PrismaClient({ adapter: new PrismaPg({ ...pool, ...shorter }) });
    clients.push(client);
    return client;
  }
  async function aLead(): Promise<{ id: string }> {
    const source = await prisma.leadSource.findFirstOrThrow({ select: { id: true } });
    const lead = { name: "Asha Example", email: "asha.limits@example.test", sourceId: source.id };
    return prisma.lead.create({ data: lead, select: { id: true } });
  }
  const failureOf = (work: Promise<unknown>) =>
    work.then(
      () => undefined,
      (error: unknown) => databaseRefusal(error)?.limit,
    );

  it("are kept by the database itself, and are longer for the worker", async () => {
    expect(await kept(prisma)).toEqual(["15s", "4s", "1min"]);
    expect(await kept(another(true))).toEqual(["2min", "15s", "1min"]);
  });

  it("end a statement that takes too long, and the connection goes on", async () => {
    const short = another(false, { statement_timeout: 200, max: 1 });
    expect(await failureOf(short.$queryRaw`SELECT pg_sleep(5)::text`)).toBe("statement");
    expect(await short.$queryRaw`SELECT 1 AS one`).toEqual([{ one: 1 }]);
    const running = await prisma.$queryRaw`
      SELECT pid FROM pg_stat_activity WHERE state = 'active' AND query LIKE 'SELECT pg_sleep(5)%'`;
    expect(running).toEqual([]);
  });

  it("end the wait for a connection when all of them are taken", async () => {
    const full = another(false, { max: 1, connectionTimeoutMillis: 200 });
    const taken = full.$queryRaw`SELECT pg_sleep(1)::text`.then(() => "done");
    expect(await failureOf(full.user.count())).toBe("connection");
    expect(await taken).toBe("done");
    expect(await full.user.count()).toBeGreaterThan(0);
  });

  it("end a transaction that was left open, so that others may have what it held", async () => {
    const lead = await aLead();
    const left = another(false, { idle_in_transaction_session_timeout: 200 });
    const opened = left.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM leads WHERE id = ${lead.id}::uuid FOR UPDATE`;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await tx.$queryRaw`SELECT 1`;
    });
    const failed = opened.then(
      () => false,
      () => true,
    );
    await new Promise((resolve) => setTimeout(resolve, 700));
    const free = prisma.$queryRaw`SELECT id FROM leads WHERE id = ${lead.id}::uuid FOR UPDATE NOWAIT`;
    expect(await free).toEqual([{ id: lead.id }]);
    expect(await failed).toBe(true);
    expect(await left.lead.count()).toBeGreaterThan(0);
  });

  it("answer somebody who waits for a record that another holds: 503, and to try again", async () => {
    const lead = await aLead();
    const admin = `Bearer ${await api.mint("local:admin")}`;
    const change = () =>
      request(api.app.getHttpServer())
        .patch(`/crm/leads/${lead.id}`)
        .set("authorization", admin)
        .send({ requirements: "By the lake" });
    let letGo: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (letGo = resolve));
    const holder = another(true).$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM leads WHERE id = ${lead.id}::uuid FOR UPDATE`;
        await held;
      },
      { timeout: 20_000 },
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    const refused = await change();
    letGo();
    await holder;
    expect([refused.status, refused.body.error?.code]).toEqual([503, "unavailable"]);
    expect(refused.headers["retry-after"]).toBe("5");
    expect((await change()).status).toBe(200);
  }, 15_000);
});
