import {
  canRemind,
  capitalised,
  clientAmount,
  countWord,
  formatAmount,
  formatNearDay,
  formatShortDay,
  indiaDay,
  listInWords,
  type ApprovalDecision,
  type ApprovalRecordType,
  type StaffApproval,
  type WeddingApprovalStanding,
} from "@ampm/core";

import type { StatusMarkProps } from "@/components/status-mark";
import { approvalKind, calledBy } from "@/features/approvals/approvals.format";
import type { AnswerChip } from "@/features/approvals/decided.format";
import { dayWords } from "@/features/requests/requests.format";

/* What the team reads about what a wedding's family was asked (TW-43, AApprTeam, D-318). */

const DAY_MS = 86_400_000;
/** Days without an answer after which someone should call them. */
const CHASE_AFTER_DAYS = 4;

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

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

/** A calendar day in a sentence: "29 December". */
export const nearDay = (day: string, now: Date): string =>
  formatNearDay(day, now, { day: "written" });

/** The same where there is little room: "29 Dec". */
const shortDay = (day: string, now: Date): string => formatShortDay(day, now, { day: "written" });

/** What kind of thing it is, and for how much where that is what they are asked: "Vendor proposal, ₹10,20,000". */
export function kindAndPrice({
  recordType,
  amount,
}: Pick<StaffApproval, "recordType" | "amount">): string {
  const price = amount ? `, ${formatAmount(clientAmount(amount.minor))}` : "";
  return `${approvalKind(recordType)}${price}`;
}

/** Who at AMPM asked them, and when: "Ishaan, 26 December", "Ishaan, today". */
export const sentBy = (
  { requestedBy, requestedAt }: Pick<StaffApproval, "requestedBy" | "requestedAt">,
  now: Date,
): string => `${requestedBy.name.trim().split(/\s+/)[0]}, ${dayWords(requestedAt, now)}`;

/** Its day has come, or it has waited long enough for a call. */
export const isToChase = (approval: StaffApproval, now: Date): boolean =>
  approval.answerBy <= indiaDay(now) || daysWaited(approval, now) >= CHASE_AFTER_DAYS;

/** Under how long it has waited: by when they should answer, and whose answer is missing once one of two has given theirs. */
export function waitingFor(approval: StaffApproval, now: Date): string {
  const by = nearDay(approval.answerBy, now);
  const left = whoIsLeft(approval);
  return left ? `For ${left}, by ${by}` : `By ${by}`;
}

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

/** What became of one they answered, at the end of its row. */
export function outcomeMark({ status }: Pick<StaffApproval, "status">): StatusMarkProps {
  if (status === "approved") return { label: "Approved", tone: "success" };
  if (status === "revision_requested") return { label: "Changes asked" };
  return { label: status === "rejected" ? "Said no" : "Replaced" };
}

/** What one they answered has under its name and at its end. */
export interface AnsweredWords {
  readonly line: string;
  /** Who said it and what it was, under words of theirs. */
  readonly meta: string | undefined;
  /** The day, where the line has no room for it. */
  readonly day: string | undefined;
}

/**
 * How an answered row reads: who and when for a yes; what they wrote for a no or a wish for changes, which the team has
 * to act on.
 *
 * @example
 * answeredWords(approval, now).line; // "Ananya, 20 December. Budget, ₹2,40,000"
 */
export function answeredWords(approval: StaffApproval, now: Date): AnsweredWords {
  const { answers, approvers, decidedAt, status } = approval;
  const who = listInWords(answers.map(({ approver }) => calledBy(approvers)(approver)));
  const day = decidedAt ? formatNearDay(decidedAt, now) : undefined;
  const what = kindAndPrice(approval);
  const said = status === "approved" ? null : answers.at(-1)?.comment;
  if (said) return { line: `“${said}”`, meta: `${who}. ${what}`, day };
  const whoAndDay = [who, day].filter(Boolean).join(", ");
  return { line: whoAndDay ? `${whoAndDay}. ${what}` : what, meta: undefined, day: undefined };
}

/**
 * Whose yes it takes, by the rule each was asked under.
 *
 * @example
 * decidersLine(waiting); // "Ananya or Kabir. One yes is enough, and we tell the other one."
 */
export function decidersLine(asked: readonly StaffApproval[]): string | null {
  const approvers = asked[0]?.approvers ?? [];
  const names = approvers.map(calledBy(approvers));
  if (names.length === 0) return null;
  if (names.length === 1) return `${names[0]} decides for the family.`;
  const every = names.length === 2 ? "both" : "all";
  const needAll = asked.filter(({ requiredDecisions }) => requiredDecisions > 1);
  if (needAll.length === asked.length) return `${listInWords(names)} ${every} need to say yes.`;
  const others = names.length === 2 ? "the other one" : "the others";
  const one = `${names.join(" or ")}. One yes is enough, and we tell ${others}.`;
  if (needAll.length === 0) return one;
  const titles = listInWords(needAll.map(({ title }) => title));
  return `${one} ${titles} ${plural(needAll.length, "needs", "need")} a yes from ${every}.`;
}

/** The whole row as a screen reader says it. */
export function rowSummary(approval: StaffApproval, now: Date): string {
  const isWaiting = approval.status === "submitted";
  const by = isWaiting ? [`answer by ${nearDay(approval.answerBy, now)}`] : [];
  const version = `version ${approval.versionNumber}`;
  return [approval.title, version, ...by, answerChip(approval, now).label].join(", ");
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

/** When they were asked, by when they should answer, and when they were last reminded, in short days (an enquiry's side). */
export function askedLine(approval: StaffApproval, now: Date): string {
  const { requestedAt, answerBy, remindedAt } = approval;
  const reminded = remindedAt ? ` Reminded ${formatShortDay(remindedAt, now)}.` : "";
  return `Asked ${formatShortDay(requestedAt, now)}, to answer by ${shortDay(answerBy, now)}.${reminded}`;
}

/** The same with its months in full: "Asked 2 November, to answer by 20 November." */
export function askedInFull(approval: StaffApproval, now: Date): string {
  const { requestedAt, answerBy, remindedAt } = approval;
  const reminded = remindedAt ? ` Reminded ${formatNearDay(remindedAt, now)}.` : "";
  return `Asked ${formatNearDay(requestedAt, now)}, to answer by ${nearDay(answerBy, now)}.${reminded}`;
}

const SAID: Readonly<Record<ApprovalDecision, string>> = {
  approved: "Said yes",
  rejected: "Said no",
  revision_requested: "Asked for changes",
};

type StaffAnswer = StaffApproval["answers"][number];

/** What one of them said and when, and who at AMPM wrote it down for them. */
export function answerLine({ decision, decidedAt, recordedBy }: StaffAnswer, now: Date): string {
  const said = `${SAID[decision]}, ${formatNearDay(decidedAt, now)}`;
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
