import type { StatsFs } from "node:fs";
import { statfs } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { Injectable } from "@nestjs/common";

/** Free and total bytes of the filesystem that holds a directory. */
export interface DiskSpace {
  readonly freeBytes: number;
  readonly totalBytes: number;
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

/** The directory's own filesystem, or its nearest parent's while it has yet to be made. */
async function statfsWhereMade(dir: string): Promise<StatsFs> {
  try {
    return await statfs(dir);
  } catch (error) {
    const parent = dirname(dir);
    if (!isMissing(error) || parent === dir) throw error;
    return statfsWhereMade(parent);
  }
}

/**
 * Reads the filesystem behind a directory with statfs. Free is what an unprivileged writer may use
 * (`bavail`: the blocks reserved for root do not count), total is the filesystem's size.
 * The store makes its directory with the first file it keeps, so on a new machine there is none to
 * measure before that file is let in: the space is then read where the directory will be made (D-277).
 *
 * @example
 * const { freeBytes } = await probe.measure("/data/storage");
 */
@Injectable()
export class DiskSpaceProbe {
  async measure(dir: string): Promise<DiskSpace> {
    const stats = await statfsWhereMade(resolve(dir));
    return { freeBytes: stats.bavail * stats.bsize, totalBytes: stats.blocks * stats.bsize };
  }
}
