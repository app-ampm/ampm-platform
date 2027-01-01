import type { Href } from "expo-router";

import {
  approvalProgress,
  capitalised,
  clientAmount,
  countWord,
  formatAmount,
  formatNearDay,
  indiaDate,
  listInWords,
  type ApprovalRecordType,
  type ClientApproval,
} from "@ampm/core";

import {
  budgetLineHref,
  familyDesignHref,
  familyInvitationHref,
  familyMenuHref,
  familyVendorHref,
} from "@/features/own-weddings/own-wedding.format";

/* What a family reads about something AMPM asked them to decide (CP-35, D-317, D-318). */

type Person = ClientApproval["approvers"][number];

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * First names, but whole ones for two who share theirs.
 *
 * @example
 * answers.map(({ approver }) => calledBy(approvers)(approver)); // ["Kabir"]
 */
export function calledBy(people: readonly Person[]): (person: Person) => string {
  return ({ id, name }) => {
    const isShared = people.some((other) => other.id !== id && given(other.name) === given(name));
    return isShared ? name : given(name);
  };
}

/** Whoever may answer besides the reader and has not: "Kabir". */
function othersToAnswer(approval: ClientApproval, readerId: string): readonly string[] {
  const { approvers, answers } = approval;
  const answered = new Set(answers.map(({ approver }) => approver.id));
  return approvers
    .filter(({ id }) => id !== readerId && !answered.has(id))
    .map(calledBy(approvers));
}

/** "Kabir", "Kabir or Ananya". */
const eitherOf = (names: readonly string[]): string => names.join(" or ");

/** Those who gave this answer, the reader first as "you". */
function whoSaid(
  { answers, approvers }: ClientApproval,
  readerId: string,
  decision = answers.at(-1)?.decision,
): readonly string[] {
  const called = calledBy(approvers);
  const said = answers.filter((answer) => answer.decision === decision);
  const names = said.map(({ approver }) => (approver.id === readerId ? "you" : called(approver)));
  return [...names].sort((a, b) => Number(b === "you") - Number(a === "you"));
}

/**
 * The people behind a settled answer, to begin a sentence with: "You", "Kabir", "You and Kabir".
 *
 * @example
 * `${answeredBy(approval, me.principal.userId)} said yes` // "Kabir said yes"
 */
export const answeredBy = (approval: ClientApproval, readerId: string): string =>
  capitalised(listInWords(whoSaid(approval, readerId)));

/** "Kabir will see this too.": who else reads what the reader writes with an answer; empty for nobody. */
export function alsoSeenBy(approval: ClientApproval, readerId: string): string {
  const { approvers } = approval;
  const names = approvers.filter(({ id }) => id !== readerId).map(calledBy(approvers));
  return names.length > 0 ? `${listInWords(names)} will see this too.` : "";
}

/**
 * Whose yes is still needed once the reader has said theirs: "Kabir" while both must, null when theirs
 * settles it.
 */
export function neededAfterYours(approval: ClientApproval, readerId: string): string | null {
  const { yes, of } = approvalProgress(approval);
  if (of - yes <= 1) return null;
  return othersToAnswer(approval, readerId)[0] ?? "one more of you";
}

/** The first names of those whose settled answer AMPM wrote down for them. */
export function recordedFor(approval: ClientApproval, readerId: string): string | null {
  const recorded = approval.answers.filter(({ recordedByAmpm }) => recordedByAmpm);
  const names = whoSaid({ ...approval, answers: recorded }, readerId);
  return names.length > 0 ? listInWords(names) : null;
}

const written = (day: string, now: Date): string =>
  formatNearDay(day, now, { day: "written" }).replaceAll(" ", "\u00A0");

/** A calendar day in India, so many days from today. */
const day = (now: Date, later = 0): string => indiaDate(now, later).toISOString().slice(0, 10);

/** The day to answer by as it is said today, "13 November" or "tomorrow", and whether it is behind us. */
function dueDay(answerBy: string, now: Date): { readonly isPast: boolean; readonly name: string } {
  const soon = { [day(now)]: "today", [day(now, 1)]: "tomorrow" }[answerBy];
  return { isPast: answerBy < day(now), name: soon ?? written(answerBy, now) };
}

/**
 * When an answer is wanted by, for the chip on what waits. Nothing closes on the day, so a past one only says so.
 *
 * @example
 * dueLabel("2026-11-13", now); // "By 13 November"
 */
export function dueLabel(answerBy: string, now: Date): string {
  const { isPast, name } = dueDay(answerBy, now);
  return `${isPast ? "Was due" : "By"} ${name}`;
}

/**
 * The home's gold card for the soonest thing that needs the reader's yes, and how many wait behind it.
 *
 * @example
 * stepWords(approval, 2, now).label; // "Needs your answer by 13 November"
 */
export function stepWords(approval: ClientApproval, others: number, now: Date) {
  const { isPast, name } = dueDay(approval.answerBy, now);
  const more = others === 1 ? " One more waits after it." : ` ${others} more wait after it.`;
  return {
    label: isPast ? `Your answer was due ${name}` : `Needs your answer by ${name}`,
    title: approval.title,
    body: `${versionLine(approval)}.${others > 0 ? more : ""}`,
  };
}

/** What each kind of record is, in a word or two. */
const KIND: Readonly<Record<ApprovalRecordType, string>> = {
  hotel_proposal: "Hotel proposal",
  vendor_proposal: "Vendor proposal",
  design_version: "Design",
  menu_version: "Menu",
  invitation_version: "Invitation",
  budget_line: "Budget",
  contract: "Contract",
  client_request: "Request",
};

/** What kind of thing a family is asked about: "Hotel proposal", "Design". */
export const approvalKind = (recordType: ApprovalRecordType): string => KIND[recordType];

type Asked = Pick<ClientApproval, "recordType" | "amount" | "versionNumber" | "requestedBy">;

/**
 * What it is, for how much where that is what they are asked, which version, and who at AMPM asked.
 *
 * @example
 * versionLine(approval); // "Hotel proposal, version 3, from Ishaan"
 * versionLine(flowers); // "Budget, ₹2,40,000, version 1, from Farah"
 */
export function versionLine({ recordType, amount, versionNumber, requestedBy }: Asked): string {
  const price = amount ? `, ${formatAmount(clientAmount(amount.minor))}` : "";
  return `${KIND[recordType]}${price}, version ${versionNumber}, from ${given(requestedBy.name)}`;
}

/** The family's own page of each kind of record; a kind with none yet can't be opened. */
const PAGES: Readonly<Partial<Record<ApprovalRecordType, (approval: ClientApproval) => Href>>> = {
  hotel_proposal: ({ recordId }) => ({
    pathname: "/portal/proposals/[id]",
    params: { id: recordId },
  }),
  budget_line: ({ wedding, opens }) => budgetLineHref(wedding.id, opens.entityId),
  vendor_proposal: ({ wedding, opens }) => familyVendorHref(wedding.id, opens.entityId),
  design_version: ({ wedding, opens }) => familyDesignHref(wedding.id, opens.entityId),
  menu_version: ({ wedding, opens }) => familyMenuHref(wedding.id, opens.entityId),
  invitation_version: ({ wedding, opens }) => familyInvitationHref(wedding.id, opens.entityId),
};

/** Where the family looks at what they are asked, and answers it. */
export const approvalHref = (approval: ClientApproval): Href | null =>
  PAGES[approval.recordType]?.(approval) ?? null;

/**
 * Under the buttons: when an answer is wanted, what a yes does, and who else can give it.
 *
 * @example
 * decideNote(approval, me, now); // "Please answer by 13 November. Your yes locks this version. Either you or Kabir can decide."
 */
export function decideNote(approval: ClientApproval, readerId: string, now: Date): string {
  const { answerBy, requiredDecisions, answers, amount } = approval;
  const locks = `Your yes locks this ${amount ? "amount" : "version"}.`;
  const others = othersToAnswer(approval, readerId);
  const said = whoSaid(approval, readerId, "approved");
  const { isPast, name } = dueDay(answerBy, now);
  const due = isPast ? `We asked for your answer by ${name}.` : `Please answer by ${name}.`;
  if (requiredDecisions > 1) {
    const both =
      answers.length > 0
        ? `${capitalised(listInWords(said))} said yes. ${locks}`
        : `You and ${others[0] ?? "one more of you"} both need to say yes.`;
    return `${due} ${both}`;
  }
  const either = others.length > 0 ? ` Either you or ${eitherOf(others)} can decide.` : "";
  return `${due} ${locks}${either}`;
}

/** Why the reader isn't asked for an answer to something that still waits. */
export interface OthersTurn {
  readonly title: string;
  readonly message: string;
  /** The same on a card's chip. */
  readonly chip: string;
}

/**
 * What stands where the buttons would, for someone who has said yes already or doesn't decide for this
 * wedding; null when their own answer is wanted, or none is any more.
 *
 * @example
 * othersTurn(approval, me)?.title; // "You said yes"
 */
export function othersTurn(approval: ClientApproval, readerId: string): OthersTurn | null {
  if (approval.status !== "submitted" || approval.canDecide) return null;
  const others = othersToAnswer(approval, readerId);
  const who = others.length > 0 ? eitherOf(others) : "someone else";
  const chip = others.length > 0 ? `Waiting for ${who}` : "Waiting";
  const hasAnswered = approval.answers.some(({ approver }) => approver.id === readerId);
  if (hasAnswered) {
    return { title: "You said yes", message: `We’re waiting for ${who} to say yes too.`, chip };
  }
  const decides = others.length > 0 ? `${who} decides this one` : "Someone else decides this one";
  return { title: decides, message: "You can still read all of it here.", chip };
}

/** What waits, the reader's own to answer before what waits for somebody else, each the soonest first. */
export const yoursFirst = (waiting: readonly ClientApproval[]): readonly ClientApproval[] =>
  [...waiting].sort((a, b) => Number(b.canDecide) - Number(a.canDecide));

/** What heads the tab: how many wait for the reader's own yes. */
export function approvalsTitle(waiting: readonly ClientApproval[], hasMore = false): string {
  const yours = waiting.filter(({ canDecide }) => canDecide).length;
  if (yours === 0) return waiting.length > 0 ? "Nothing needs your yes" : "You’re up to date";
  if (hasMore) return "These need your yes";
  return `${capitalised(countWord(yours))} ${yours === 1 ? "thing needs" : "things need"} your yes`;
}

/** Under the title: who else can answer, and in what order they stand. */
export function approvalsLine(waiting: readonly ClientApproval[], readerId: string): string {
  const [first] = waiting;
  if (!first) return "We’ll tell you when there’s something to decide.";
  const order = waiting.length > 1 ? " The soonest comes first." : "";
  const others = othersToAnswer(first, readerId);
  const isOneWedding = waiting.every(({ wedding }) => wedding.id === first.wedding.id);
  if (!waiting.some(({ canDecide }) => canDecide) && (!isOneWedding || others.length === 0))
    return "Someone else answers these. You can still look at each.";
  if (!isOneWedding || others.length === 0)
    return waiting.length > 1 ? `Look at each, then tell us.${order}` : "Look at it, then tell us.";
  if (!first.canDecide) return `${capitalised(eitherOf(others))} can still decide.${order}`;
  if (first.requiredDecisions > 1) return `You and ${others[0]} both need to say yes.${order}`;
  return `Either you or ${eitherOf(others)} can decide.${order}`;
}
