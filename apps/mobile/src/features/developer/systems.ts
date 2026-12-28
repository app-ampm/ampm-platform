import { isUpToDate, type PhoneApps, type UpdatesBoard } from "@ampm/core";
import type { IconName, StatusTone } from "@ampm/ui";

import { isGitHubHeard, reportNow, type Known } from "./knowledge";
import { isPhoneBehind } from "./phone-changes";

/*
 * The four things the Updates tab watches (D-440), and in a word how each stands. The same word is on the tile and over
 * the open panel, so that the two can't disagree. No fetching.
 */

export const SYSTEMS = ["live", "phones", "github", "connections"] as const;
export type System = (typeof SYSTEMS)[number];

export interface SystemWords {
  readonly name: string;
  readonly icon: IconName;
  /** What it is, for whoever opens it. */
  readonly about: string;
}

export const SYSTEM_WORDS: Readonly<Record<System, SystemWords>> = {
  live: {
    name: "Website and portal",
    icon: "globe",
    about:
      "What clients, hotels and your team use: the website, the portal and the server behind both. New work is merged on GitHub first, and that changes nothing here. When you are ready, one button puts the newest version live. The server copies the database first, starts the new version, and goes back by itself if it doesn’t answer.",
  },
  phones: {
    name: "Phone apps",
    icon: "smartphone",
    about:
      "The app on people’s phones. An update brings it to the version that is live, the next time somebody opens it. Only a change to the app itself, such as a new permission, needs a new app from Expo.",
  },
  github: {
    name: "GitHub",
    icon: "package",
    about:
      "Where AMPM’s code is kept and tested. Every change comes in as a pull request. Once it is merged into main, all tests run again, and only a version that passed them can go live.",
  },
  connections: {
    name: "Connections",
    icon: "key",
    about: "Everything outside AMPM that this page and the platform rely on.",
  },
};

export interface Standing {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon?: null;
}

const NOT_KNOWN: Standing = { label: "Not known yet", tone: "neutral", icon: null };
/** It was known once: the server told, and then went silent. */
const NOT_KNOWN_NOW: Standing = { label: "Not known now", tone: "neutral", icon: null };

const unknownOf = ({ report }: UpdatesBoard): Standing => (report ? NOT_KNOWN_NOW : NOT_KNOWN);

function liveStanding(board: UpdatesBoard): Standing {
  const { current } = board;
  const report = reportNow(board);
  if (current && (current.kind === "release" || current.kind === "roll_back")) {
    return { label: "At work", tone: "warning" };
  }
  if (!report) return unknownOf(board);
  if (report.parts.some(({ state }) => state === "down")) {
    return { label: "Not running", tone: "danger" };
  }
  if (isUpToDate(report)) return { label: "Up to date", tone: "success" };
  if (!report.server || !report.portal || !report.latest) return NOT_KNOWN;
  return report.waitingCount
    ? { label: `${report.waitingCount} waiting`, tone: "warning" }
    : { label: "Look at it", tone: "danger" };
}

const PHONES_SAY: Readonly<Record<Exclude<PhoneApps["state"], "known">, Standing>> = {
  no_key: { label: "Needs a key", tone: "danger" },
  key_refused: { label: "Needs a new key", tone: "danger" },
  no_answer: { label: "No answer", tone: "neutral", icon: null },
};

function phonesStanding({ board, phones }: Known): Standing {
  if (!phones) return NOT_KNOWN;
  if (phones.state !== "known") return PHONES_SAY[phones.state];
  const isMaking = phones.apps.some(({ making }) => making === "yes");
  if (isMaking) return { label: "Being made", tone: "warning" };
  const made = phones.apps.filter(({ build }) => build !== null);
  if (made.length === 0) return { label: "No app yet", tone: "neutral", icon: null };
  const behind = made.map((app) => isPhoneBehind(app, reportNow(board)));
  if (behind.includes(true)) return { label: "Update waiting", tone: "warning" };
  return behind.includes(null) ? unknownOf(board) : { label: "Up to date", tone: "success" };
}

const TESTS_SAY = {
  passed: { label: "Tests passed", tone: "success" },
  failed: { label: "Tests failed", tone: "danger" },
  running: { label: "Tests running", tone: "warning" },
  unknown: { label: "No answer", tone: "neutral", icon: null },
} as const satisfies Record<string, Standing>;

function gitHubStanding(board: UpdatesBoard, now: Date): Standing {
  const report = reportNow(board);
  if (!report) return unknownOf(board);
  return isGitHubHeard(board, now) ? TESTS_SAY[report.checks] : TESTS_SAY.unknown;
}

function connectionsStanding({ board, keys }: Known): Standing {
  if (!board.isHelperHere) return { label: "Needs attention", tone: "danger" };
  if (!keys) return NOT_KNOWN;
  if (keys.sets.some(({ isReadable }) => !isReadable)) {
    return { label: "Needs attention", tone: "danger" };
  }
  const missing = keys.sets.filter(({ source }) => source === "none").length;
  return missing > 0
    ? { label: `${missing} not set`, tone: "warning" }
    : { label: "All set", tone: "success" };
}

/**
 * How a system stands, in a word or two.
 *
 *   standingOf("live", known, new Date()); // { label: "3 waiting", tone: "warning" }
 */
export function standingOf(system: System, known: Known, now: Date): Standing {
  if (system === "live") return liveStanding(known.board);
  if (system === "phones") return phonesStanding(known);
  if (system === "github") return gitHubStanding(known.board, now);
  return connectionsStanding(known);
}
