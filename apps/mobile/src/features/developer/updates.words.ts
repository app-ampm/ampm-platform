import {
  formatMoment,
  UPDATE_STEPS,
  type AppPlatform,
  type GitHubTest,
  type PhoneApp,
  type ServerPart,
  type UpdateJob,
  type UpdateRefusal,
  type UpdateStep,
  type VersionInfo,
} from "@ampm/core";

import { whenLabel } from "@/features/admin/when.format";

/* What the Developer page's updates say (D-437). Plain words; a version is named by what it brought and when. */

/** Why a button waits, said beside it. Nothing is said while something runs: the page shows that itself. */
export const REFUSAL_WORDS: Readonly<Record<UpdateRefusal, string | null>> = {
  busy: null,
  up_to_date: null,
  no_helper: "The server isn’t listening for updates just now.",
  not_known: "The server hasn’t said yet what it runs.",
  checks_running:
    "The tests of the newest version are still running. This usually takes some minutes.",
  checks_failed: "The tests of the newest version failed, so it can’t go live.",
  checks_unknown: "GitHub hasn’t said how the tests of the newest version went.",
  wedding_live: "A wedding is on. Updates wait until it is over.",
  no_room: "The server’s disk is too full for an update.",
  nothing_before: "The server keeps no earlier version to go back to.",
  not_latest: "A newer version came in. Look at it first.",
};

const STEP_WORDS: Readonly<Record<UpdateStep, string>> = {
  checking: "Checking",
  building_portal: "Building the portal",
  updating_server: "Updating the server and the website",
  publishing_portal: "Publishing the portal",
  preparing_app: "Preparing the app",
  sending_app: "Sending it to Expo",
};

export const PLATFORM_WORDS: Readonly<Record<AppPlatform, string>> = {
  ios: "iPhone",
  android: "Android",
};

const PART_WORDS: Readonly<Record<ServerPart["part"], string>> = {
  server: "Server",
  worker: "Background work",
  website: "Website",
  portal: "Portal",
};
export const partWords = (part: ServerPart["part"]): string => PART_WORDS[part];

/** A version by the first seven characters of its name, as GitHub writes it: "63685d6". */
export const shortCommit = (commit: string): string => commit.slice(0, 7);

/** Which version it is: "63685d6, pull request 394, merged 27 Dec 2026, 22:45". */
export const versionLine = ({ commit, pull, committedAt }: VersionInfo): string =>
  [
    shortCommit(commit),
    pull === null ? null : `pull request ${pull}`,
    `merged ${formatMoment(committedAt)}`,
  ]
    .filter(Boolean)
    .join(", ");

/** The steps of the job that runs, and which of them it is at. A job nobody has taken yet is before the first. */
export function jobSteps({ kind, status, step }: UpdateJob): {
  readonly steps: readonly { readonly key: string; readonly label: string }[];
  readonly current: number;
} {
  const names = UPDATE_STEPS[kind];
  const at = step ? names.indexOf(step) : 0;
  return {
    steps: names.map((name) => ({ key: name, label: stepLabel(name, kind) })),
    current: status === "waiting" ? -1 : Math.max(at, 0),
  };
}

function stepLabel(step: UpdateStep, kind: UpdateJob["kind"]): string {
  if (step === "updating_server" && kind === "roll_back") return "Starting the version before";
  if (step === "publishing_portal" && kind === "roll_back") return "Putting the portal back";
  return STEP_WORDS[step];
}

const DOING: Readonly<Record<UpdateJob["kind"], string>> = {
  release: "Putting the newest version live",
  roll_back: "Going back to the version before",
  app_update: "Sending an update to the phones",
  app_build: "Making a new app",
};

/** The heading over a job that waits or runs. */
export const jobDoing = ({ kind, platform }: UpdateJob): string =>
  kind === "app_build" && platform ? `Making a new ${PLATFORM_WORDS[platform]} app` : DOING[kind];

/** What a job that has ended was, as the list says it. */
export function jobDone({ kind, status, platform, message }: UpdateJob): string {
  const phone = platform ? `${PLATFORM_WORDS[platform]} app` : "app";
  if (status === "failed") {
    return {
      release: "New version not put live",
      roll_back: "Not gone back",
      app_update: "Update not sent to the phones",
      app_build: `New ${phone} not made`,
    }[kind];
  }
  return {
    release: "New version put live",
    roll_back: "Went back to the version before",
    app_update: `Update sent to the phones${message ? `: ${message}` : ""}`,
    app_build: `New ${phone} sent to Expo to be made`,
  }[kind];
}

/** How many changes are not live yet: "3 new changes". */
export const changesWord = (count: number): string =>
  count === 1 ? "1 new change" : `${count} new changes`;

/** A time inside a sentence: "today, 10:14". */
export function whenIn(iso: string, now: Date): string {
  const label = whenLabel(iso, now);
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** An app by the numbers its stores show: "1.0.0 (8)". Null when Expo gave none. */
export const appNumber = ({
  version,
  number,
}: Pick<NonNullable<PhoneApp["build"]>, "version" | "number">): string | null =>
  [version, number ? `(${number})` : null].filter(Boolean).join(" ") || null;

/**
 * How the tests went, in numbers: "All 15 passed", "1 of 16 failed", "9 of 16 done". The one that sums them up comes last,
 * so while GitHub still calls them running none of them has the last word.
 */
export function testsWords(tests: readonly GitHubTest[], isRunning = false): string {
  const count = (state: GitHubTest["state"]): number =>
    tests.filter((test) => test.state === state).length;
  if (tests.length === 0) return "They haven’t begun";
  if (count("failed") > 0) return `${count("failed")} of ${tests.length} failed`;
  if (count("running") > 0) return `${tests.length - count("running")} of ${tests.length} done`;
  if (isRunning) return `${tests.length} done, and the last is still to come`;
  const skipped = count("skipped");
  return skipped > 0
    ? `${count("passed")} passed, ${skipped} not needed`
    : `All ${tests.length} passed`;
}

/** How long a test took: "45 s", "17 min 47 s". */
export function tookWords(seconds: number | null): string {
  if (seconds === null) return "Not known";
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds} s` : `${minutes} min ${seconds % 60} s`;
}
