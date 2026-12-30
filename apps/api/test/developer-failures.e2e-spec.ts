import { randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi, type TestApi } from "./start-api.js";

const LONG_AGO = new Date(Date.now() - 40 * 86_400_000);

/* That nobody but the Super Admin reaches it is in `developer.e2e-spec.ts`, with the page's other addresses. */
describe("What failed, on the Developer page (e2e)", () => {
  let app: NestExpressApplication;
  let mint: TestApi["mint"];
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app.close();
  });

  it("lists the jobs and the messages that failed, and nobody's address (D-452)", async () => {
    const asha = await prisma.user.findFirstOrThrow({ where: { identitySubject: "local:pm" } });
    const jobName = `test.failed.${randomUUID()}`;
    const startedAt = new Date(Date.now() - 60_000);
    const run = { jobName, idempotencyKey: jobName, startedAt };
    const failed = { status: "failed" as const, error: "refused <asha.test@example.com>" };
    await prisma.jobRun.create({ data: { ...run, ...failed, error: "the time before" } });
    // As the backup scripts write theirs: by the database's clock, which is finer than JavaScript's.
    await prisma.$executeRaw`
      INSERT INTO job_runs (id, job_name, idempotency_key, status, error, started_at)
      VALUES (gen_random_uuid(), ${jobName}, ${jobName}, 'failed', ${failed.error},
              date_trunc('milliseconds', now()) + interval '123 microseconds')`;
    const message = { channel: "email", templateKey: jobName, status: "failed" } as const;
    await prisma.notification.createMany({
      data: [
        { ...message, recipientType: "user", recipientId: asha.id, sentAt: startedAt },
        { ...message, recipientType: "guest", recipientId: randomUUID() },
        { ...message, recipientType: "user", recipientId: asha.id, status: "sent" },
        // Older than the thirty days it looks back.
        { ...message, recipientType: "guest", recipientId: randomUUID(), createdAt: LONG_AGO },
      ],
    });
    try {
      const { status, body, headers } = await request(app.getHttpServer())
        .get("/admin/developer/failures")
        .set("authorization", `Bearer ${await mint("local:admin")}`);
      expect(status).toBe(200);
      expect(headers["cache-control"]).toBe("no-store");
      // Jobs run in the API itself here: there is no queue that could be out of reach.
      expect(body.data.isQueueHeard).toBe(true);
      const job = body.data.jobs.find(({ name }: { name: string }) => name === jobName);
      expect(job).toMatchObject({
        times: 2,
        problem: "refused <[address]>",
        hasWorkedSince: false,
      });
      const messages = body.data.messages.filter(
        ({ templateKey }: { templateKey: string }) => templateKey === jobName,
      );
      expect(messages).toHaveLength(2);
      expect(messages).toContainEqual(
        expect.objectContaining({ recipientType: "user", to: asha.name, hadLeft: true }),
      );
      expect(messages).toContainEqual(
        expect.objectContaining({ recipientType: "guest", to: null, hadLeft: false }),
      );
      expect(JSON.stringify(body)).not.toMatch(/@|recipientId|recipientAddress/);
    } finally {
      await prisma.jobRun.deleteMany({ where: { jobName } });
      await prisma.notification.deleteMany({ where: { templateKey: jobName } });
    }
  });
});
