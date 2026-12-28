import { z } from "zod";

import { isoDateTime } from "./common";

/*
 * What the helper on the server finds when it looks (D-437, D-440): what runs, what is on GitHub, and what happened. It is
 * written by another program in another language (deploy/update_helper/report.py), which a release replaces some minutes
 * after the API: what came with D-440 is therefore "not known" when it is missing, and the rest of the report still reads.
 */

/** Whole, as git writes it. */
export const commitId = z.string().regex(/^[0-9a-f]{40}$/);

/** An address that opens in the browser: https alone, whatever the other side wrote. */
export const httpsUrl = z.url({ protocol: /^https$/ });

/** One change: a commit of the main branch. */
export const versionInfo = z.object({
  commit: commitId,
  /** What it brought, in plain words. */
  subject: z.string(),
  committedAt: isoDateTime,
  /** The number of the pull request it came with. */
  pull: z.number().int().positive().nullable().default(null),
});
export type VersionInfo = z.infer<typeof versionInfo>;

/** The most changes the helper names of what waits; it always says how many there are. */
export const WAITING_CHANGES_MAX = 30;
/** How far back it goes through main. */
export const MAIN_CHANGES_MAX = 100;

/** The four things a release replaces, as they run now. */
export const serverPart = z.object({
  part: z.enum(["server", "worker", "website", "portal"]),
  version: versionInfo.nullable(),
  /** The portal is files, so it is there or not; the others answer their health check, are starting, or don't run. */
  state: z.enum(["running", "starting", "down"]),
  since: isoDateTime.nullable(),
});
export type ServerPart = z.infer<typeof serverPart>;

/** A version that began to run: put live, or gone back to. */
export const serverRelease = z.object({
  version: versionInfo,
  kind: z.enum(["release", "back"]),
  at: isoDateTime,
});
export type ServerRelease = z.infer<typeof serverRelease>;

/** What a change of main means for the apps on phones: nothing, an update, or perhaps a new app. */
export const phoneNeed = z.enum(["nothing", "update", "new_app"]);
export type PhoneNeed = z.infer<typeof phoneNeed>;

/** One test GitHub ran on the newest version. */
export const gitHubTest = z.object({
  name: z.string(),
  state: z.enum(["passed", "failed", "running", "skipped"]),
  seconds: z.number().int().nonnegative().nullable(),
  url: httpsUrl,
});
export type GitHubTest = z.infer<typeof gitHubTest>;

/** A pull request that is still open: work that is not on main yet. */
export const openPull = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  openedAt: isoDateTime,
});
export type OpenPull = z.infer<typeof openPull>;

export const gitHubReport = z.object({
  /** "owner/name", as in its address. */
  repository: z.string(),
  branch: z.string(),
  /** When the helper last got main from it. */
  fetchedAt: isoDateTime.nullable(),
  tests: z.array(gitHubTest),
  /** Main, the newest first. */
  changes: z.array(versionInfo.extend({ phones: phoneNeed })).max(MAIN_CHANGES_MAX),
  /** Null when GitHub didn't say. */
  pulls: z.array(openPull).nullable(),
});
export type GitHubReport = z.infer<typeof gitHubReport>;

/** What the helper found when it last looked. What it could not find out is null, never a guess. */
export const serverReport = z.object({
  /** What the server and the website run, and what the portal does. */
  server: versionInfo.nullable(),
  portal: versionInfo.nullable(),
  /** What going back would bring; null when there is nothing kept. */
  previous: versionInfo.nullable(),
  latest: versionInfo.nullable(),
  /** The tests GitHub runs on the latest version. */
  checks: z.enum(["passed", "failed", "running", "unknown"]),
  waiting: z.array(versionInfo).max(WAITING_CHANGES_MAX),
  waitingCount: z.number().int().nonnegative().nullable(),
  /** The wedding an update has to wait for, by its number and last day. */
  weddingLive: z.string().nullable(),
  freeDiskGb: z.number().nonnegative().nullable(),
  parts: z.array(serverPart).default([]),
  /** The newest first. */
  releases: z.array(serverRelease).default([]),
  /** How many changes to the database come with the newest version, and how many came since the one to go back to. */
  databaseChanges: z
    .object({
      coming: z.number().int().nonnegative().nullable(),
      sincePrevious: z.number().int().nonnegative().nullable(),
    })
    .default({ coming: null, sincePrevious: null }),
  github: gitHubReport.nullable().default(null),
});
export type ServerReport = z.infer<typeof serverReport>;
