import {
  capitalised,
  countWord,
  formatNearDay,
  listInWords,
  type ShownStanding,
  type ShownVersion,
} from "@ampm/core";

import { dueLabel } from "@/features/approvals/approvals.format";

import type { Chip } from "./version.format";

/*
 * What a family reads about any version AMPM showed it: a design's (CP-28, CP-29, D-337) or an invitation's (CP-30,
 * D-338). No fetching.
 */

/** "Ishaan", of Ishaan Sethi. */
export const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

type Version = Pick<ShownVersion, "status" | "versionNumber" | "shared" | "answer">;

/** Whoever answered, as the reader is told it: "You", "Kabir". */
const answeredBy = ({ by }: NonNullable<Version["answer"]>, readerId: string): string =>
  by.id === readerId ? "You" : given(by.name);

/**
 * What happened with one version, for its card and under its name.
 *
 * @example
 * versionLine(version, me, now); // "Kabir asked for changes on 2 November"
 */
export function versionLine(version: Version, readerId: string, now: Date): string {
  const { status, answer, shared } = version;
  if (!answer) {
    const day = formatNearDay(shared.at, now);
    return status === "superseded" ? `Shared ${day}, then replaced` : `Shared ${day}`;
  }
  const who = answeredBy(answer, readerId);
  const on = `on ${formatNearDay(answer.at, now)}`;
  switch (status) {
    case "approved":
      return `${who} said yes ${on}`;
    case "rejected":
      return `${who} said no ${on}`;
    case "revision_requested":
      return `${who} asked for changes ${on}`;
    // What a replaced version was answered isn't kept beside it, only that it was, and the words.
    case "superseded":
    case "shared":
      return `${who} answered ${on}`;
  }
}

/** "Version 3, now" for the newest they were shown, "Version 2" for one before it. */
export const versionLabel = (
  { versionNumber }: Pick<Version, "versionNumber">,
  isNewest: boolean,
): string => `Version ${versionNumber}${isNewest ? ", now" : ""}`;

/** Whether this is the version it stands at for them: the newest they were shown. */
export const isNewest = (
  { versions }: { readonly versions: readonly { readonly id: string }[] },
  { id }: { readonly id: string },
): boolean => versions[0]?.id === id;

interface Placed {
  readonly standing: ShownStanding;
  readonly version: Pick<Version, "status" | "answer">;
  /** The day AMPM asked for an answer by, while it waits for one. */
  readonly answerBy: string | undefined;
}

/** " 20 December": the day of their answer, to end a few words with; nothing where there is none. */
const answeredOn = ({ answer }: Pick<Version, "answer">, now: Date): string =>
  answer ? ` ${formatNearDay(answer.at, now)}` : "";

/**
 * Where it stands, in a few words: the day to answer by while it waits for them, and the day they answered after.
 *
 * @example
 * standingChip({ standing: "approved", version, answerBy: undefined }, now).label; // "Approved 20 December"
 */
export function standingChip({ standing, version, answerBy }: Placed, now: Date): Chip {
  if (standing === "waiting")
    return {
      label: answerBy ? dueLabel(answerBy, now) : "To decide",
      tone: "danger",
      icon: "alert-circle",
    };
  if (standing === "approved")
    return { label: `Approved${answeredOn(version, now)}`, tone: "success" };
  if (version.status === "rejected") return { label: "You said no", tone: "neutral", icon: "x" };
  const label =
    version.status === "revision_requested"
      ? `Changes asked${answeredOn(version, now)}`
      : "Being changed";
  return { label, tone: "warning", icon: "edit" };
}

/** One of them as a list has it: the version it stands at, and the day AMPM asked for an answer by. */
interface Listed {
  readonly standing: ShownStanding;
  readonly current: Version & { readonly summary: string | null; readonly answerBy: string };
}

/** The chip of its card in the list. */
export const cardChip = ({ standing, current }: Listed, now: Date): Chip =>
  standingChip({ standing, version: current, answerBy: current.answerBy }, now);

/**
 * The line of words on its card: what AMPM says of it, or what they last said themselves.
 *
 * @example
 * cardLine(design, me, now); // "Kabir asked for changes on 2 November"
 */
export function cardLine({ current }: Listed, readerId: string, now: Date): string {
  const { status, summary, answer } = current;
  if (summary && (status === "shared" || status === "approved")) return summary;
  if (answer?.comment) return `“${answer.comment}”`;
  return versionLine(current, readerId, now);
}

/** On a version before the one it stands at, which asks for nothing any more. */
export const EARLIER: Chip = { label: "Earlier version", tone: "neutral" };

/**
 * What heads a page of them: how many are theirs to decide, how many AMPM is changing, and how many are settled.
 *
 * @example
 * standingsHeadline(designs, "Your designs"); // "One to decide and two settled"
 */
function standingsHeadline(
  records: readonly { readonly standing: ShownStanding }[],
  whenNone: string,
): string {
  const part = (standing: ShownStanding, words: string): string | null => {
    const howMany = records.filter((record) => record.standing === standing).length;
    return howMany > 0 ? `${countWord(howMany)} ${words}` : null;
  };
  const parts = [
    part("waiting", "to decide"),
    part("in_progress", "being changed"),
    part("approved", "settled"),
  ].filter((words) => words !== null);
  return parts.length > 0 ? capitalised(listInWords(parts)) : whenNone;
}

/**
 * Under the title of a page of them: how they stand, and then `line`, which is said of them all while the wedding is ahead.
 *
 * @example
 * standingsLine(designs, DESIGNS_LINE); // "One to decide and two settled. Nothing is made until you say yes to it."
 */
export function standingsLine(
  records: readonly { readonly standing: ShownStanding }[],
  line: string,
  isOver = false,
): string {
  const headline = standingsHeadline(records, "");
  return [headline && `${headline}.`, isOver ? "" : line].filter(Boolean).join(" ");
}

/**
 * The question asked once more before a yes to a version. `settles` is what the last yes does; where somebody else of
 * the family must say yes too, that is what comes next instead.
 *
 * @example
 * sureOfVersion({ versionNumber: 3 }, "That settles the design.", null).title; // "Say yes to version 3?"
 */
export function sureOfVersion(
  { versionNumber }: Pick<Version, "versionNumber">,
  settles: string,
  needed: string | null,
): { readonly title: string; readonly description: string } {
  const then = needed ? `It’s settled once ${needed} says yes too.` : settles;
  return {
    title: `Say yes to version ${versionNumber}?`,
    description: `${then} You can’t change your answer here afterwards.`,
  };
}
