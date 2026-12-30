import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { PrismaService } from "../../../db/prisma.service.js";
import type { Env } from "../../../env.js";
import type { JobQueue } from "../../../jobs/job-queue.js";
import type { StorageAdapter } from "../../../storage/storage.types.js";
import {
  FILE_SWEEP_BATCH,
  FILE_SWEEP_CRON,
  fileSweepJob,
  HotelFormFileSweepService,
} from "./hotel-form-file-sweep.service.js";
import type { ExpiredFile, HotelFormFilesRepository } from "./hotel-form-files.repository.js";

/*
 * The hourly expiry of files registered and never sent (D-197 §5): each is expired, giving its place back,
 * and the bytes a cut-off send may have left under its planned key are removed with a photo's renditions;
 * a run passes over full batches until one is short, and is recorded on job_runs.
 */

const NOW = new Date("2026-12-15T10:23:00.000Z");

function build(batches: ExpiredFile[][], worker = false) {
  const expire = vi.fn(async () => batches.shift() ?? []);
  const register = vi.fn();
  const scheduleRepeatable = vi.fn(async () => undefined);
  const create = vi.fn(async () => ({ id: "run-1" }));
  const update = vi.fn(async () => ({ id: "run-1" }));
  const deleteObject = vi.fn(async (_key: string) => undefined);
  const { logger } = createMemoryLogger("debug");
  const service = new HotelFormFileSweepService(
    { register, scheduleRepeatable } as unknown as JobQueue,
    { expire } as unknown as HotelFormFilesRepository,
    { jobRun: { create, update } } as unknown as PrismaService,
    logger as unknown as AppLogger,
    { deleteObject } as unknown as StorageAdapter,
    { JOB_WORKER: worker } as unknown as Env,
  );
  return { service, expire, scheduleRepeatable, update, deleteObject };
}

describe("HotelFormFileSweepService", () => {
  it("schedules the job hourly in the worker only", async () => {
    const api = build([]);
    await api.service.onModuleInit();
    expect(api.scheduleRepeatable).not.toHaveBeenCalled();
    const worker = build([], true);
    await worker.service.onModuleInit();
    expect(worker.scheduleRepeatable).toHaveBeenCalledWith(fileSweepJob, FILE_SWEEP_CRON, {});
  });

  it("expires full batches until one is short, removing a cut-off send's bytes and renditions", async () => {
    const full = Array.from({ length: FILE_SWEEP_BATCH }, (_, i) => ({
      id: `f${i}`,
      storageKey: null,
    }));
    const built = build([full, [{ id: "late", storageKey: "hotel_info_request/r/files/late" }]]);
    await expect(built.service.run(NOW)).resolves.toBe(FILE_SWEEP_BATCH + 1);
    expect(built.expire).toHaveBeenCalledTimes(2);
    expect(built.deleteObject.mock.calls.map(([key]) => key)).toEqual([
      "hotel_info_request/r/files/late",
      "hotel_info_request/r/files/late.web.webp",
      "hotel_info_request/r/files/late.medium.webp",
      "hotel_info_request/r/files/late.thumb.webp",
      "hotel_info_request/r/files/late.web",
      "hotel_info_request/r/files/late.thumb",
    ]);
    expect(built.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "succeeded",
          detailJson: { expired: FILE_SWEEP_BATCH + 1 },
        }),
      }),
    );
  });

  it("records a failed run and fails", async () => {
    const built = build([]);
    built.expire.mockRejectedValueOnce(new Error("lock timeout"));
    await expect(built.service.run(NOW)).rejects.toThrow("lock timeout");
    expect(built.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "failed" }) }),
    );
  });
});
