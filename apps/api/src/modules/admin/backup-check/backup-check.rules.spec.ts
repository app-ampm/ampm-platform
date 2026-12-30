import { describe, expect, it } from "vitest";

import type { Env } from "../../../env.js";
import { isLate, watchedBackups } from "./backup-check.rules.js";

const NOW = new Date("2026-12-31T05:10:00.000Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 60 * 60 * 1000);
const env = (nodeEnv: string, storage: string) =>
  ({ NODE_ENV: nodeEnv, STORAGE_PROVIDER: storage }) as unknown as Env;

describe("The backup check's rules (D-451)", () => {
  it("call a backup late once a night and two hours have gone by", () => {
    expect(isLate(hoursAgo(26), NOW)).toBe(false);
    expect(isLate(hoursAgo(26.1), NOW)).toBe(true);
  });

  it("expect both on production, only the database's where the files are stored elsewhere, and none on a developer's machine", () => {
    expect(watchedBackups(env("production", "local"))).toEqual(["database", "files"]);
    expect(watchedBackups(env("production", "s3"))).toEqual(["database"]);
    expect(watchedBackups(env("development", "local"))).toEqual([]);
    expect(watchedBackups(env("test", "local"))).toEqual([]);
  });
});
