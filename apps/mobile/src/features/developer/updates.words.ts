import {
  formatMoment,
  isUpToDate,
  UPDATE_STEPS,
  type AppPlatform,
  type PhoneApp,
  type ServerReport,
  type UpdateJob,
  type UpdateRefusal,
  type UpdateStep,
  type VersionInfo,
} from "@ampm/core";

/* What the Developer page's updates say (D-437). Plain words; a version is named by what it brought and when. */

/** Why a button waits, said beside it. Nothing is said while something runs: the page shows that itself. */
export const REFUSAL_WORDS: Readonly<Record<UpdateRefusal, string | null>> = {
  busy: null,
  up_to_date: null,
  no_helper: "The server isn’t listening for updates just now.",
  not_known: "The server hasn’t said yet what it runs.",
  checks_running:
    "The tests of the latest version are still running. This usually takes some minutes.",
  checks_failed: "The tests of the latest version failed, so it can’t go live.",
  checks_unknown: "GitHub hasn’t said how the tests of the latest version went.",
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

/** "Show a map", and when it was made. */
export const versionDate = (version: VersionInfo): string =>
  `${formatMoment(version.committedAt)} · ${version.commit.slice(0, 7)}`;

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
  release: "Putting the latest version live",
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

/** The card's heading: what matters most of what is live. */
export function liveHeading(report: ServerReport): string {
  if (isUpToDate(report)) return "The latest version is live";
  const { waitingCount } = report;
  if (waitingCount !== null && waitingCount > 0) return `${changesWord(waitingCount)} to put live`;
  return "What is live";
}

/** An app as its owner knows it: "1.0.0 (8), made 24 Dec 2026". */
export function buildWords({ build }: PhoneApp): string | null {
  if (!build) return null;
  const { version, number, madeAt } = build;
  const name = [version, number ? `(${number})` : null].filter(Boolean).join(" ") || "Made";
  return madeAt ? `${name}, made ${formatMoment(madeAt)}` : name;
}

/** Whether this kind of phone runs what the server runs, as far as anybody can tell. */
export function hasLiveVersion(app: PhoneApp, report: ServerReport | null): boolean {
  const live = report?.server?.commit;
  if (!live) return false;
  return (app.update?.commit ?? app.build?.commit) === live;
}
