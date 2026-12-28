import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { updatesBoard, type ServerReport, type StartUpdateJob } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi, type TestApi } from "./start-api.js";

const HELPER = fileURLToPath(new URL("../../../deploy/update_helper", import.meta.url));

/**
 * The helper of the server is Python and speaks SQL of its own to the tables of the Developer page (D-437). Here its
 * statements run against the real ones, between two requests of the page; psql stands in for the database's container.
 */
describe("The update helper and the Developer page (e2e)", () => {
  let app: NestExpressApplication;
  let mint: TestApi["mint"];
  let prisma: PrismaService;

  // Prisma's own part of the address is not libpq's.
  const url = (process.env["DATABASE_URL"] ?? "").replace(/\?.*$/, "");

  beforeAll(async () => {
    // The API writes times without their zone, so it and the helper agree where the database keeps UTC: on the server
    // (infra/postgres/postgresql.conf) and in CI, but not on a developer's own unless both are told to.
    vi.stubEnv("DATABASE_URL", `${url}?options=-c%20timezone%3DUTC`);
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await clear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
    vi.unstubAllEnvs();
  });

  async function clear() {
    await prisma.updateJob.deleteMany();
    await prisma.serverReport.deleteMany();
  }

  /** Runs one line of the helper's db.py and answers what it printed, as JSON. */
  function helper(line: string, ...given: string[]): unknown {
    const script = `import sys, json, db; print(json.dumps(${line}))`;
    const answer = execFileSync("python3", ["-B", "-c", script, ...given], {
      env: { ...process.env, PGTZ: "UTC", PYTHONPATH: HELPER, AMPM_HELPER_PSQL: `psql ${url}` },
      encoding: "utf8",
    });
    return JSON.parse(answer);
  }

  const call = async (method: "get" | "post", path: string, body?: object) =>
    request(app.getHttpServer())
      [method](`/admin/developer/updates${path}`)
      .set("authorization", `Bearer ${await mint("local:admin")}`)
      .send(body);
  const board = async () => updatesBoard.parse((await call("get", "")).body.data);
  const ask = (body: StartUpdateJob) => call("post", "/jobs", body);

  const version = (letter: string) => ({
    commit: letter.repeat(40),
    subject: 'It\'s a "quoted" change; DROP TABLE users',
    committedAt: "2027-01-01T00:00:00.000Z",
    pull: null,
  });
  const REPORT: ServerReport = {
    server: version("a"),
    portal: version("a"),
    previous: version("9"),
    latest: version("b"),
    checks: "passed",
    waiting: [version("b")],
    waitingCount: 1,
    weddingLive: null,
    freeDiskGb: 30,
    parts: [{ part: "worker", version: version("a"), state: "running", since: null }],
    releases: [{ version: version("a"), kind: "release", at: "2027-01-01T00:10:00.000Z" }],
    databaseChanges: { coming: 1, sincePrevious: null },
    github: null,
  };
  const RELEASE = { kind: "release", commit: "b".repeat(40) } as const;

  it("says that it is there, and what it found, word for word", async () => {
    expect((await board()).isHelperHere).toBe(false);
    helper("db.beat()");
    expect(await board()).toMatchObject({ isHelperHere: true, report: null });
    helper("db.save_report(json.loads(sys.argv[1]))", JSON.stringify(REPORT));
    expect((await board()).report).toEqual(REPORT);
  });

  it("hears that it should look again, until it has", async () => {
    expect(helper("db.is_asked()")).toBe(false);
    await call("post", "/look");
    expect(helper("db.is_asked()")).toBe(true);
    helper("db.save_report(json.loads(sys.argv[1]))", JSON.stringify(REPORT));
    expect(helper("db.is_asked()")).toBe(false);
  });

  it("takes a job once, says how far it is, and ends it", async () => {
    expect(helper("db.take()")).toBeNull();
    expect((await ask(RELEASE)).status).toBe(200);
    const job = helper("db.take()") as { id: string };
    expect(job).toMatchObject({ kind: "release", commit: RELEASE.commit });
    expect(helper("db.take()")).toBeNull();
    helper("db.progress(sys.argv[1], 'updating_server', sys.argv[2])", job.id, "it's\nbuilding");
    expect((await board()).current).toMatchObject({
      status: "running",
      step: "updating_server",
      log: "it's\nbuilding",
    });
    helper("db.finish(sys.argv[1], 'done')", job.id);
    const { current, history } = await board();
    expect(current).toBeNull();
    expect(history[0]).toMatchObject({ status: "done", problem: null, log: "done" });
  });

  it("ends one that failed with its reason, and one that was broken off with the helper", async () => {
    await ask(RELEASE);
    const job = helper("db.take()") as { id: string };
    helper("db.finish(sys.argv[1], 'log', 'The tests didn\\'t pass.')", job.id);
    expect((await board()).history[0]).toMatchObject({
      status: "failed",
      problem: "The tests didn't pass.",
    });
    await ask(RELEASE);
    helper("db.take()");
    helper("db.fail_interrupted()");
    const { current, history } = await board();
    expect(current).toBeNull();
    expect(history[0]?.problem).toContain("interrupted");
  });

  it("leaves a job that waited too long, and hears of no wedding while none is live", async () => {
    await ask(RELEASE);
    await prisma.updateJob.updateMany({
      where: { status: "waiting" },
      data: { createdAt: new Date(Date.now() - 11 * 60_000) },
    });
    expect(helper("db.take()")).toBeNull();
    expect(typeof (helper("db.live_wedding()") ?? "")).toBe("string");
  });
});
