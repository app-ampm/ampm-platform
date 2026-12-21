import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DiskSpaceProbe } from "./disk-space.probe.js";

describe("DiskSpaceProbe", () => {
  const probe = new DiskSpaceProbe();
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "ampm-disk-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("reads the free and total bytes behind a directory", async () => {
    const { freeBytes, totalBytes } = await probe.measure(dir);
    expect(freeBytes).toBeGreaterThan(0);
    expect(totalBytes).toBeGreaterThanOrEqual(freeBytes);
  });

  it("reads where a directory will be made, while the first file has yet to make it (D-277)", async () => {
    const { totalBytes } = await probe.measure(dir);
    const later = await probe.measure(join(dir, "storage", "hotel"));
    expect(later.totalBytes).toBe(totalBytes);
  });

  it("still fails on a path no directory can stand at", async () => {
    await writeFile(join(dir, "a-file"), "");
    await expect(probe.measure(join(dir, "a-file", "storage"))).rejects.toThrow("ENOTDIR");
  });
});
