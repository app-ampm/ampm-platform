import { z } from "zod";

import { authenticatorCode as code } from "./authenticator-code";
import { isoDateTime, storableText, uuid } from "./common";
import { commitId, httpsUrl, serverReport, type ServerReport } from "./server-report";

/*
 * What runs, what is new and what is being put live, on the Developer page (D-437). A helper on the server does the work:
 * it reads what a Super Admin asked for, and writes back what it found and how far it is. Nothing here names a command: the
 * helper knows four jobs and refuses everything else.
 */

/**
 * `release` puts the latest version live on the server, the website and the portal; `roll_back` puts back the one before;
 * `app_update` sends the app's screens to installed phones; `app_build` makes a new app where that is not enough.
 */
export const updateJobKind = z.enum(["release", "roll_back", "app_update", "app_build"]);
export type UpdateJobKind = z.infer<typeof updateJobKind>;

export const updateJobStatus = z.enum(["waiting", "running", "done", "failed"]);
export type UpdateJobStatus = z.infer<typeof updateJobStatus>;

/** How far a running job is. */
export const updateStep = z.enum([
  "checking",
  "building_portal",
  "updating_server",
  "publishing_portal",
  "preparing_app",
  "sending_app",
]);
export type UpdateStep = z.infer<typeof updateStep>;

/** The steps of each kind of job, in order. */
export const UPDATE_STEPS: Readonly<Record<UpdateJobKind, readonly UpdateStep[]>> = {
  release: ["checking", "building_portal", "updating_server", "publishing_portal"],
  roll_back: ["checking", "updating_server", "publishing_portal"],
  app_update: ["checking", "preparing_app", "sending_app"],
  app_build: ["checking", "preparing_app", "sending_app"],
};

export const appPlatform = z.enum(["ios", "android"]);
export type AppPlatform = z.infer<typeof appPlatform>;

/**
 * What a Super Admin asks for, with the code of their authenticator app. A release names the version that was on the page,
 * so that nothing newer slips in.
 */
export const startUpdateJob = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("release"), commit: commitId, code }),
  z.object({ kind: z.literal("roll_back"), code }),
  z.object({
    kind: z.literal("app_update"),
    message: storableText().min(3, "Say in a few words what changed").max(200),
    code,
  }),
  z.object({ kind: z.literal("app_build"), platform: appPlatform, code }),
]);
export type StartUpdateJob = z.infer<typeof startUpdateJob>;

export const updateJob = z.object({
  id: uuid,
  kind: updateJobKind,
  status: updateJobStatus,
  step: updateStep.nullable(),
  commit: z.string().nullable(),
  message: z.string().nullable(),
  platform: appPlatform.nullable(),
  /** Why it failed, in plain words. */
  problem: z.string().nullable(),
  /** The last lines it wrote, for whoever has to look into it. */
  log: z.string().nullable(),
  requestedBy: z.string(),
  requestedAt: isoDateTime,
  startedAt: isoDateTime.nullable(),
  finishedAt: isoDateTime.nullable(),
});
export type UpdateJob = z.infer<typeof updateJob>;

/** One phone system: the app that is out there, and the update it took last. */
export const phoneApp = z.object({
  platform: appPlatform,
  /** The newest finished app; null when none was ever made. */
  build: z
    .object({
      version: z.string().nullable(),
      number: z.string().nullable(),
      madeAt: isoDateTime.nullable(),
      commit: z.string().nullable(),
    })
    .nullable(),
  /** Whether a new one is being made, or the last try failed. */
  making: z.enum(["no", "yes", "failed"]),
  /** The last update that fits this app. */
  update: z
    .object({ message: z.string(), sentAt: isoDateTime, commit: z.string().nullable() })
    .nullable(),
});
export type PhoneApp = z.infer<typeof phoneApp>;

/** An app Expo made, or tried to. */
export const madeApp = z.object({
  id: z.string(),
  platform: appPlatform,
  version: z.string().nullable(),
  number: z.string().nullable(),
  outcome: z.enum(["made", "making", "failed", "stopped"]),
  madeAt: isoDateTime.nullable(),
  commit: z.string().nullable(),
  /** Its page on expo.dev, which has the file to install and what went wrong. */
  url: httpsUrl,
});
export type MadeApp = z.infer<typeof madeApp>;

/** An update the phones were sent. One that went to both systems is one line. */
export const sentUpdate = z.object({
  id: z.string(),
  platforms: z.array(appPlatform),
  message: z.string(),
  sentAt: isoDateTime,
  commit: z.string().nullable(),
});
export type SentUpdate = z.infer<typeof sentUpdate>;

/** The phones' side, asked of Expo; without its key, or without an answer, only why. */
export const phoneApps = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("known"),
    apps: z.array(phoneApp),
    /** AMPM's app on Expo, "@owner/name", and the channel its installed apps listen to. */
    project: z.string(),
    channel: z.string(),
    /** Both the newest first. */
    made: z.array(madeApp),
    sent: z.array(sentUpdate),
  }),
  z.object({ state: z.literal("no_key") }),
  z.object({ state: z.literal("key_refused") }),
  z.object({ state: z.literal("no_answer") }),
]);
export type PhoneApps = z.infer<typeof phoneApps>;

export const updatesBoard = z.object({
  /** When the helper was last heard of; null when it was never set up. */
  helperSeenAt: isoDateTime.nullable(),
  isHelperHere: z.boolean(),
  report: serverReport.nullable(),
  reportedAt: isoDateTime.nullable(),
  /** The one that waits or runs. */
  current: updateJob.nullable(),
  history: z.array(updateJob),
  /** Whether a job asks for the code of the authenticator app. */
  asksForCode: z.boolean(),
});
export type UpdatesBoard = z.infer<typeof updatesBoard>;

/** The helper looks every few seconds; after this long without a word it is not there. */
export const HELPER_SILENT_MS = 3 * 60_000;
/** A request nobody picked up in this time lapses, so that it does not start by surprise. */
export const JOB_LAPSES_MS = 10 * 60_000;
/** Room a release needs, as deploy/redeploy-prod.sh asks for. */
export const RELEASE_NEEDS_GB = 8;

/** Why a job can't be asked for now. */
export type UpdateRefusal =
  | "no_helper"
  | "busy"
  | "not_known"
  | "up_to_date"
  | "checks_running"
  | "checks_failed"
  | "checks_unknown"
  | "wedding_live"
  | "no_room"
  | "nothing_before"
  | "not_latest";

/** The board as far as the refusals read it. */
export type RefusalFacts = Pick<UpdatesBoard, "isHelperHere" | "report" | "current">;

const CHECKS_SAY = {
  failed: "checks_failed",
  running: "checks_running",
  unknown: "checks_unknown",
} as const;

/** Whether both sides of what is live are the latest version. */
export function isUpToDate({ server, portal, latest }: ServerReport): boolean {
  return latest !== null && server?.commit === latest.commit && portal?.commit === latest.commit;
}

function releaseRefusal(report: ServerReport): UpdateRefusal | null {
  if (!report.latest) return "not_known";
  if (isUpToDate(report)) return "up_to_date";
  if (report.checks !== "passed") return CHECKS_SAY[report.checks];
  if (report.weddingLive !== null) return "wedding_live";
  if (report.freeDiskGb !== null && report.freeDiskGb < RELEASE_NEEDS_GB) return "no_room";
  return null;
}

/**
 * Why this job can't start now, or null when it can: the page greys the button with it, the API refuses by it, and the
 * helper looks at everything once more before it touches anything.
 *
 * @example
 * updateRefusal("release", board); // "checks_running"
 */
export function updateRefusal(kind: UpdateJobKind, facts: RefusalFacts): UpdateRefusal | null {
  const { isHelperHere, report, current } = facts;
  if (!isHelperHere) return "no_helper";
  if (current) return "busy";
  if (!report) return "not_known";
  if (kind === "release") return releaseRefusal(report);
  if (kind === "roll_back") return report.previous ? null : "nothing_before";
  if (!report.server) return "not_known";
  // To the phones is a deployment as well, and none is made while a wedding is live (T-14).
  return report.weddingLive === null ? null : "wedding_live";
}
