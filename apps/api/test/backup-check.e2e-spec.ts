import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import {
  BACKUP_CHECK_JOB_NAME,
  BACKUPS,
} from "../src/modules/admin/backup-check/backup-check.rules.js";
import { BackupCheckService } from "../src/modules/admin/backup-check/backup-check.service.js";
import { startApi } from "./start-api.js";

const PREFIX = "e2e-backup-";
const HOUR = 60 * 60 * 1000;
const { database, files } = BACKUPS;
const NOTICES = { templateKey: { in: [database.notice, files.notice] } };
const RUNS = { jobName: { in: [BACKUP_CHECK_JOB_NAME, database.jobName, files.jobName] } };

/**
 * The worker's look at the nightly backups (D-451, AC-22.3) against the migrated test database: who hears that one is
 * missing, on which ways, and how often. The backups themselves are written down by `infra/pgbackrest/backup.sh` and
 * `deploy/app-ampmverse/backup-media.sh`; here their rows are made by hand. Times are counted back from now, since the
 * notices carry the moment they were made. Synthetic people only.
 */
describe("The backup check (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let check: BackupCheckService;
  const users: Record<string, string> = {};
  const now = new Date();
  const hoursOn = (hours: number) => new Date(now.getTime() + hours * HOUR);

  async function backedUp(
    jobName: string,
    hoursAgo: number,
    status: "succeeded" | "failed" = "succeeded",
  ) {
    const at = hoursOn(-hoursAgo);
    await prisma.jobRun.create({
      data: {
        jobName,
        idempotencyKey: `${jobName}:${at.toISOString()}`,
        status,
        startedAt: at,
        finishedAt: at,
        createdAt: at,
      },
    });
  }
  /** What a person was sent about the backups, as "channel template status", sorted. */
  async function noticesOf(name: string): Promise<string[]> {
    const rows = await prisma.notification.findMany({
      where: { recipientId: users[name], ...NOTICES },
    });
    return rows.map((row) => `${row.channel} ${row.templateKey} ${row.status}`).sort();
  }
  async function person(name: string, roleKey: string): Promise<void> {
    const role = await prisma.role.findFirstOrThrow({ where: { roleKey } });
    const user = await prisma.user.create({
      data: {
        userType: "staff",
        name: `E2E Backup ${name}`,
        email: `${PREFIX}${name}@example.com`,
        status: "active",
        identitySubject: `${PREFIX}${name}`,
        roles: { create: { roleId: role.id } },
      },
    });
    users[name] = user.id;
  }
  async function forgetRuns(): Promise<void> {
    await prisma.notification.deleteMany({ where: NOTICES });
    await prisma.jobRun.deleteMany({ where: RUNS });
  }
  async function forgetPeople(): Promise<void> {
    const mine = { identitySubject: { startsWith: PREFIX } };
    await prisma.userRole.deleteMany({ where: { user: mine } });
    await prisma.user.deleteMany({ where: mine });
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    check = app.get(BackupCheckService);
    await forgetPeople();
    await person("sa", "super_admin");
    await person("ht", "hotel_team");
  });
  beforeEach(forgetRuns);
  afterAll(async () => {
    await forgetRuns();
    await forgetPeople();
    await app.close();
  });

  it("says nothing while last night's backups are there", async () => {
    await backedUp(database.jobName, 25);
    await backedUp(files.jobName, 25);

    expect(await check.run(["database", "files"])).toEqual({ late: [] });
    expect(await noticesOf("sa")).toEqual([]);
  });

  it("tells the Super Admins, in the app and by email, once a night has gone by without one", async () => {
    await backedUp(database.jobName, 27);
    await backedUp(files.jobName, 3);

    expect(await check.run(["database", "files"])).toEqual({ late: ["database"] });

    expect(await noticesOf("sa")).toEqual([
      `email ${database.notice} sent`,
      `in_app ${database.notice} delivered`,
    ]);
    expect(await noticesOf("ht")).toEqual([]);
  });

  it("doesn't take a night that failed for a backup", async () => {
    await backedUp(files.jobName, 50);
    await backedUp(files.jobName, 2, "failed");

    expect(await check.run(["files"])).toEqual({ late: ["files"] });
    expect(await noticesOf("sa")).toHaveLength(2);
  });

  it("says it once a day until there is a new one, and again when that one grows old", async () => {
    await backedUp(database.jobName, 27);
    await check.run(["database"]);
    await check.run(["database"], hoursOn(1));
    await check.run(["database"], hoursOn(22));
    expect(await noticesOf("sa")).toHaveLength(2);

    await check.run(["database"], hoursOn(24));
    expect(await noticesOf("sa")).toHaveLength(4);

    await backedUp(database.jobName, 0);
    expect(await check.run(["database"], hoursOn(25))).toEqual({ late: [] });
    expect(await noticesOf("sa")).toHaveLength(4);

    expect(await check.run(["database"], hoursOn(27))).toEqual({ late: ["database"] });
    expect(await noticesOf("sa")).toHaveLength(6);
  });

  it("gives a new server a day to make its first one, and then says that there is none", async () => {
    expect(await check.run(["database"])).toEqual({ late: [] });
    expect(await noticesOf("sa")).toEqual([]);

    // The same first look, a day and three hours ago.
    await prisma.jobRun.updateMany({
      where: { jobName: BACKUP_CHECK_JOB_NAME },
      data: { startedAt: hoursOn(-27) },
    });
    expect(await check.run(["database"])).toEqual({ late: ["database"] });
    await check.run(["database"], hoursOn(1));
    expect(await noticesOf("sa")).toHaveLength(2);
  });

  it("writes each look down with what it found", async () => {
    await backedUp(database.jobName, 27);
    await check.run(["database"]);

    const runs = await prisma.jobRun.findMany({ where: { jobName: BACKUP_CHECK_JOB_NAME } });
    expect(runs.map(({ status, detailJson }) => ({ status, detailJson }))).toEqual([
      { status: "succeeded", detailJson: { late: ["database"] } },
    ]);
  });
});
