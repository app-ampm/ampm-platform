import {
  isUpToDate,
  listInWords,
  RELEASE_NEEDS_GB,
  updateRefusal,
  type ServerPart,
  type ServerReport,
  type UpdateJob,
  type UpdateRefusal,
  type UpdatesBoard,
} from "@ampm/core";

import type { Found } from "./attention-item";
import { isGitHubHeard, wasTakenOff } from "./knowledge";
import { changesWord, jobDone, partWords, whenIn } from "./updates.words";

/* What needs the Super Admin of the server, its versions and GitHub (D-440). Only from a report that is of now. */

const DAY_MS = 24 * 60 * 60_000;

const isOfTheServer = ({ kind }: UpdateJob): boolean => kind === "release" || kind === "roll_back";

/** Going back starts the server and its background work on the version before, and touches neither of the other two. */
const GOES_BACK: readonly ServerPart["part"][] = ["server", "worker"];

function down({ parts }: ServerReport): Found {
  const gone = parts.filter(({ state }) => state === "down").map(({ part }) => part);
  if (gone.length === 0) return null;
  const advice = gone.some((part) => GOES_BACK.includes(part))
    ? "go back to the version before."
    : "somebody has to look at it on the server.";
  return {
    key: "down",
    icon: "siren",
    title: `Not running: ${listInWords(gone.map(partWords))}`,
    detail: `It may be starting again. If it stays like this, ${advice}`,
    to: "live",
  };
}

/** The last thing that was asked for, if it failed within a day and nothing was asked for since. */
function failedJob({ history: [job], current }: UpdatesBoard, now: Date): Found {
  if (current || job?.status !== "failed" || !job.finishedAt) return null;
  if (now.getTime() - Date.parse(job.finishedAt) > DAY_MS) return null;
  return {
    key: "failed-job",
    icon: "alert-triangle",
    title: `${jobDone(job)}, ${whenIn(job.finishedAt, now)}`,
    detail: job.problem ?? "The history of this part has what the server wrote.",
    to: isOfTheServer(job) ? "live" : "phones",
  };
}

function failedTests({ checks, latest }: ServerReport): Found {
  if (checks !== "failed") return null;
  return {
    key: "tests",
    icon: "x-circle",
    title: "The tests of the newest version failed",
    detail: `“${latest?.subject ?? "It"}” can’t go live until they pass. What is live now is not touched.`,
    to: "github",
  };
}

function halfDone({ server, portal, latest }: ServerReport): Found {
  if (!server || !portal || server.commit !== latest?.commit) return null;
  if (portal.commit === server.commit) return null;
  return {
    key: "half",
    icon: "alert-triangle",
    title: "The portal is older than the server",
    detail:
      "The last update didn’t come as far as the portal. Put the newest version live once more.",
    to: "live",
  };
}

/** A side of what is live whose version nobody knows, as after a deployment by hand from a changed copy. */
function unknownVersion({ server, portal }: ServerReport): Found {
  const sides = [server ? null : "the server", portal ? null : "the portal"];
  const unknown = sides.filter((side) => side !== null);
  if (unknown.length === 0) return null;
  return {
    key: "version",
    icon: "alert-triangle",
    title: `It isn’t known which version runs on ${listInWords(unknown)}`,
    detail: "The server has no note of it. The next update from this page writes it down.",
    to: "live",
  };
}

function disk({ freeDiskGb }: ServerReport): Found {
  if (freeDiskGb === null || freeDiskGb >= RELEASE_NEEDS_GB) return null;
  return {
    key: "disk",
    icon: "alert-triangle",
    title: "The server’s disk is nearly full",
    detail: `${freeDiskGb} GB are free, and an update needs ${RELEASE_NEEDS_GB}.`,
    to: "live",
  };
}

const WAITS_FOR: Partial<Readonly<Record<UpdateRefusal, string>>> = {
  busy: "It can once what runs now is done.",
  checks_running: "Its tests are still running.",
  checks_unknown: "GitHub hasn’t said how its tests went.",
  no_room: "The server has no room for it.",
};

/** New work that is not live: ready, or what it waits for. */
function waiting(report: ServerReport, board: UpdatesBoard): Found {
  const { waitingCount, checks, weddingLive, latest } = report;
  if (!waitingCount || !latest || isUpToDate(report) || checks === "failed") return null;
  if (board.current && isOfTheServer(board.current)) return null;
  const about = { key: "waiting", icon: "alert-circle", to: "live", isPassing: true } as const;
  const newest = `The newest is “${latest.subject}”.`;
  const changes = changesWord(waitingCount);
  const isOne = waitingCount === 1;
  if (wasTakenOff(report)) {
    const detail = `You went back from “${latest.subject}”. Put it live again only once you know what was wrong.`;
    return { ...about, title: "The newest version was taken off again", detail };
  }
  const refusal = updateRefusal("release", board);
  if (refusal === null) {
    const title = `${changes} ${isOne ? "is" : "are"} ready to put live`;
    return {
      ...about,
      icon: "upload",
      title,
      detail: `${newest} All tests passed.`,
      isPassing: false,
    };
  }
  if (refusal === "wedding_live") {
    const title = `${changes} ${isOne ? "waits" : "wait"} for a wedding to end`;
    return { ...about, title, detail: `${weddingLive ?? "One is on"}. ${newest}` };
  }
  const detail = [newest, WAITS_FOR[refusal]].filter(Boolean).join(" ");
  return { ...about, title: `${changes} can’t go live yet`, detail };
}

/** GitHub is silent, so there may be new work that nobody here knows of. */
function silentGitHub(report: ServerReport, board: UpdatesBoard, now: Date): Found {
  const isSaid = report.checks !== "unknown" || Boolean(report.waitingCount);
  if (report.latest && isSaid && isGitHubHeard(board, now)) return null;
  const readAt = report.github?.fetchedAt;
  const last = readAt ? `It last did ${whenIn(readAt, now)}. ` : "";
  return {
    key: "github",
    icon: "wifi-off",
    title: "GitHub doesn’t answer the server",
    detail: `${last}What is new there shows up here once it does.`,
    to: "github",
    isPassing: true,
  };
}

/** What there is to know of the server, the most urgent first; of a job alone while the server hasn't said how things are. */
export function serverItems(
  report: ServerReport | null,
  board: UpdatesBoard,
  now: Date,
): readonly Found[] {
  const failed = failedJob(board, now);
  if (!report) return [failed];
  const half = halfDone(report);
  // One matter: the update that broke off before the portal, and what is still to be put live because of it.
  const isSaidByHalf = half !== null && failed?.to === "live";
  return [
    down(report),
    isSaidByHalf ? null : failed,
    failedTests(report),
    half,
    unknownVersion(report),
    disk(report),
    half ? null : waiting(report, board),
    silentGitHub(report, board, now),
  ];
}
