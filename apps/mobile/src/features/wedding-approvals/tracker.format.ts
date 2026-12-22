import {
  canRemind,
  capitalised,
  countWord,
  decidedCount,
  formatShortDay,
  indiaDay,
  listInWords,
  type ApprovalCounts,
  type ApprovalDecision,
  type ApprovalRecordType,
  type StaffApproval,
  type WeddingApprovalStanding,
} from "@ampm/core";

import { calledBy } from "@/features/approvals/approvals.format";
import type { AnswerChip } from "@/features/approvals/decided.format";

/* What the team reads about what a wedding's family was asked (TW-43, Admin-Approvals, D-318). */

const DAY_MS = 86_400_000;
/** Days without an answer after which someone should call them. */
const CHASE_AFTER_DAYS = 4;

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

/**
 * What heads the tab: how many wait for the family.
 *
 * @example
 * trackerTitle({ waiting: 4, approved: 9, changesAsked: 0, declined: 0 }); // "Four with the client"
 */
export function trackerTitle(counts: ApprovalCounts): string {
  if (counts.waiting > 0) return `${capitalised(countWord(counts.waiting))} with the client`;
  return decidedCount(counts) > 0 ? "Everything is answered" : "Nothing asked yet";
}

/** Whole days in India since they were asked. */
function daysWaited({ requestedAt }: Pick<StaffApproval, "requestedAt">, now: Date): number {
  const asked = Date.parse(indiaDay(new Date(requestedAt)));
  return Math.round((Date.parse(indiaDay(now)) - asked) / DAY_MS);
}

/** "1 day", "4 days"; "today" for one they were asked today. */
export function waited(approval: Pick<StaffApproval, "requestedAt">, now: Date): string {
  const days = daysWaited(approval, now);
  return days < 1 ? "today" : `${days} ${plural(days, "day", "days")}`;
}

/** The table's "Waiting" column. */
export function waitingCell(approval: StaffApproval, now: Date): string {
  return approval.status === "submitted" ? capitalised(waited(approval, now)) : "Decided";
}

/** A calendar day as a chip or a cell says it: "29 Dec". */
export const shortDay = (day: string, now: Date): string =>
  formatShortDay(day, now, { day: "written" });

/** Its day has come, or it has waited long enough for a call. */
const isToChase = (approval: StaffApproval, now: Date): boolean =>
  approval.answerBy <= indiaDay(now) || daysWaited(approval, now) >= CHASE_AFTER_DAYS;

/** The first names of those who gave this answer. */
function whoSaid({ answers, approvers }: StaffApproval, decision: ApprovalDecision): string {
  const called = calledBy(approvers);
  const names = answers
    .filter((answer) => answer.decision === decision)
    .map(({ approver }) => called(approver));
  return names.length === 2 && approvers.length === 2 ? "both" : listInWords(names);
}

/** Someone of two has said yes: whose turn it is. */
function whoIsLeft({ answers, approvers }: StaffApproval): string | null {
  if (answers.length === 0) return null;
  const left = approvers.filter(({ hasAnswered }) => !hasAnswered).map(calledBy(approvers));
  return left.length > 0 ? listInWords(left) : null;
}

/**
 * What became of it, on a chip: who said yes or no, that changes were asked for, or that it still waits and
 * whether to chase it.
 *
 * @example
 * answerChip(approval, now); // { label: "Yes, from Ananya", tone: "success" }
 */
export function answerChip(approval: StaffApproval, now: Date): AnswerChip {
  switch (approval.status) {
    case "approved":
      return { label: `Yes, from ${whoSaid(approval, "approved")}`, tone: "success" };
    case "rejected":
      return { label: `No, from ${whoSaid(approval, "rejected")}`, tone: "neutral", icon: "x" };
    case "revision_requested":
      return { label: "Changes asked", tone: "neutral", icon: "edit" };
    case "superseded":
      return { label: "Replaced", tone: "neutral" };
    case "draft":
    case "submitted": {
      if (isToChase(approval, now)) return { label: "Chase", tone: "danger", icon: "bell" };
      const left = whoIsLeft(approval);
      return { label: left ? `Waiting for ${left}` : "Waiting", tone: "warning" };
    }
  }
}

/** The whole row as a screen reader says it. */
export function rowSummary(approval: StaffApproval, now: Date): string {
  const by = `answer by ${shortDay(approval.answerBy, now)}`;
  const version = `version ${approval.versionNumber}`;
  return [approval.title, version, by, answerChip(approval, now).label].join(", ");
}

/** What reminding the family comes to just now: whom about, or why not today. */
export interface RemindState {
  readonly label: string;
  readonly canSend: boolean;
}

/**
 * The button that reminds the family of everything they have not answered; null while nothing waits.
 *
 * @example
 * remindState(waiting, now)?.label; // "Remind them about 4"
 */
export function remindState(waiting: readonly StaffApproval[], now: Date): RemindState | null {
  if (waiting.length === 0) return null;
  const count = waiting.filter((approval) => canRemind(approval, now)).length;
  if (count > 0) return { label: `Remind them about ${count}`, canSend: true };
  const today = indiaDay(now);
  const wasReminded = waiting.some(
    ({ remindedAt }) => remindedAt !== null && indiaDay(new Date(remindedAt)) === today,
  );
  return { label: wasReminded ? "Reminded today" : "Remind from tomorrow", canSend: false };
}

/** The toast once the reminders are off. */
export const remindedWords = (people: number): string =>
  people === 1 ? "One of them has a reminder" : "They each have a reminder";

/** When they were asked, by when they should answer, and when they were last reminded. */
export function askedLine(approval: StaffApproval, now: Date): string {
  const { requestedAt, answerBy, remindedAt } = approval;
  const reminded = remindedAt ? ` Reminded ${formatShortDay(remindedAt, now)}.` : "";
  return `Asked ${formatShortDay(requestedAt, now)}, to answer by ${shortDay(answerBy, now)}.${reminded}`;
}

const SAID: Readonly<Record<ApprovalDecision, string>> = {
  approved: "Said yes",
  rejected: "Said no",
  revision_requested: "Asked for changes",
};

type StaffAnswer = StaffApproval["answers"][number];

/** What one of them said and when, and who at AMPM wrote it down for them. */
export function answerLine({ decision, decidedAt, recordedBy }: StaffAnswer, now: Date): string {
  const said = `${SAID[decision]}, ${formatShortDay(decidedAt, now)}`;
  return recordedBy ? `${said}. Written down by ${recordedBy.name}` : said;
}

/** Those who asked for changes that no new version has answered yet, newest first. */
export const changesAsked = (decided: readonly StaffApproval[]): readonly StaffApproval[] =>
  decided.filter(({ status }) => status === "revision_requested");

/** The kinds of key approval, as a sentence says them. */
const KEY_NAMES: Readonly<Record<ApprovalRecordType, string>> = {
  hotel_proposal: "the hotel",
  vendor_proposal: "the vendors",
  design_version: "the designs",
  menu_version: "the menus",
  invitation_version: "the invitations",
  budget_line: "the budget",
  contract: "the contract",
  client_request: "their requests",
};

/**
 * What still keeps a wedding from getting ready.
 *
 * @example
 * openKeysLine([{ recordType: "hotel_proposal", state: "waiting" }]); // "They haven’t said yes to the hotel yet."
 */
export const openKeysLine = (open: WeddingApprovalStanding["keys"]): string =>
  `They haven’t said yes to ${listInWords(open.map(({ recordType }) => KEY_NAMES[recordType]))} yet.`;

/** Who has waited longest and for how long, for the wedding's own page. */
export function longestWait(waiting: readonly StaffApproval[], now: Date): string | null {
  const [first, ...rest] = waiting;
  if (!first) return null;
  const longest = rest.reduce(
    (most, each) => (each.requestedAt < most.requestedAt ? each : most),
    first,
  );
  if (daysWaited(longest, now) < 1) {
    return rest.length === 0 ? `They were asked about ${first.title} today.` : "All asked today.";
  }
  const time = waited(longest, now);
  return rest.length === 0
    ? `${longest.title} has waited ${time}.`
    : `${longest.title} has waited longest, ${time}.`;
}

/** "Two decisions are with the family". */
export const withFamilyTitle = (waiting: number): string =>
  `${capitalised(countWord(waiting))} ${plural(waiting, "decision is", "decisions are")} with the family`;
