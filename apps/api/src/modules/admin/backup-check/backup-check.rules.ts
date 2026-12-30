import type { Env } from "../../../env.js";

const HOUR_MS = 60 * 60 * 1000;
/** Both are made once a night, so the newest is a day old at most, and as much older as a night's run takes. */
const LATE_AFTER_HOURS = 26;

/** The check's name, on its definition and on every `job_runs` row it records. */
export const BACKUP_CHECK_JOB_NAME = "system.backup_check";

/**
 * AMPM's own nightly backups: under which name each writes its runs down on `job_runs`, and the notice that says it is
 * missing. The database's comes from `infra/pgbackrest/backup.sh`, the files' from `deploy/app-ampmverse/backup-media.sh`.
 */
export const BACKUPS = {
  database: { jobName: "backup.pgbackrest", notice: "system.database_backup_late" },
  files: { jobName: "backup.media", notice: "system.files_backup_late" },
} as const;
export type Backup = keyof typeof BACKUPS;

/**
 * Which backups there should be: production makes them, a developer's machine none. Files kept elsewhere (`s3`) are that
 * service's to keep, so only those stored on the server itself count.
 */
export function watchedBackups(env: Pick<Env, "NODE_ENV" | "STORAGE_PROVIDER">): readonly Backup[] {
  if (env.NODE_ENV !== "production") return [];
  return env.STORAGE_PROVIDER === "local" ? ["database", "files"] : ["database"];
}

/** Whether a night has gone by since `at` without a new backup. */
export function isLate(at: Date, now: Date): boolean {
  return now.getTime() - at.getTime() > LATE_AFTER_HOURS * HOUR_MS;
}
