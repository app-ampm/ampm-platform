import { describe, expect, it, vi } from "vitest";

import type { Env } from "../../../env.js";
import type { JobQueue } from "../../../jobs/job-queue.js";
import type { NoticeSender } from "../notification/notice-sender.js";
import type { StaffAlertRecipients } from "../notification/staff-alert-recipients.js";
import type { BackupCheckRepository } from "./backup-check.repository.js";
import { BACKUP_CHECK_CRON, backupCheckJob, BackupCheckService } from "./backup-check.service.js";

/*
 * When the backup check runs, and what it leaves behind when it can't (D-451). What it finds and whom it tells is in
 * test/backup-check.e2e-spec.ts.
 */

function build(env: Partial<Env>, runs: Partial<BackupCheckRepository> = {}) {
  const register = vi.fn();
  const scheduleRepeatable = vi.fn(async () => undefined);
  const service = new BackupCheckService(
    { register, scheduleRepeatable } as unknown as JobQueue,
    runs as BackupCheckRepository,
    {} as NoticeSender,
    {} as StaffAlertRecipients,
    env as Env,
  );
  return { service, register, scheduleRepeatable };
}

describe("BackupCheckService", () => {
  it("looks every hour from production's worker", async () => {
    const { service, scheduleRepeatable } = build({ JOB_WORKER: true, NODE_ENV: "production" });
    await service.onModuleInit();
    expect(scheduleRepeatable).toHaveBeenCalledExactlyOnceWith(
      backupCheckJob,
      BACKUP_CHECK_CRON,
      {},
    );
  });

  it("isn't scheduled where nothing is backed up, nor by the API", async () => {
    for (const env of [
      { JOB_WORKER: true, NODE_ENV: "development" },
      { JOB_WORKER: false, NODE_ENV: "production" },
    ] as const) {
      const { service, scheduleRepeatable } = build(env);
      await service.onModuleInit();
      expect(scheduleRepeatable).not.toHaveBeenCalled();
    }
  });

  it("marks a look that broke as failed and lets the queue try again", async () => {
    const fail = vi.fn(async () => undefined);
    const { service } = build(
      {},
      {
        start: async () => "run-1",
        lastGood: async () => Promise.reject(new Error("connection reset")),
        fail,
      },
    );
    await expect(service.run(["database"])).rejects.toThrow("connection reset");
    expect(fail).toHaveBeenCalledExactlyOnceWith(
      "run-1",
      expect.stringContaining("connection reset"),
    );
  });
});
