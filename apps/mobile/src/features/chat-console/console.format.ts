import {
  capitalised,
  countWord,
  type ConversationListQuery,
  type ConversationView,
} from "@ampm/core";

import { lastActivity } from "@/features/chat/chat.format";

import type { ConsoleView } from "./console-address";

/** As many as the API gives at once: the longest wait is only known once all who wait are here. */
const EVERYONE_WAITING = 100;

/** What the API is asked for a view. */
export function viewQuery(view: ConsoleView): Partial<Omit<ConversationListQuery, "cursor">> {
  if (view === "waiting") return { status: "open", limit: EVERYONE_WAITING };
  if (view === "mine") return { status: "active", assignee: "me" };
  if (view === "unassigned") return { status: "active", assignee: "none" };
  if (view === "closed") return { status: "closed" };
  return { status: "active" };
}

/** What the queue shows: a view's chats or, while somebody is looked for, every chat that names them. */
export function queueQuery(view: ConsoleView, words: string): ReturnType<typeof viewQuery> {
  return words ? { status: "all", q: words } : viewQuery(view);
}

/** Minutes the client has waited for AMPM: since their last message, while the conversation is theirs to answer. */
export function waitingMinutes(conversation: ConversationView, now: Date): number | null {
  if (conversation.status !== "open" || conversation.lastMessage?.senderType !== "client")
    return null;
  const since = Date.parse(conversation.lastMessageAt);
  if (Number.isNaN(since)) return null;
  return Math.max(0, Math.floor((now.getTime() - since) / 60_000));
}

/** "3 min", "2 h", "4 d": how long, as the queue says it. */
export function waitLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (24 * 60))} d`;
}

/** Nobody has taken it and the client has waited at least the configured minutes (TW-98 "States"). */
export function isOverdue(
  conversation: ConversationView,
  now: Date,
  alertMinutes: number,
): boolean {
  const waited = waitingMinutes(conversation, now);
  return conversation.assignee === null && waited !== null && waited >= alertMinutes;
}

/** Longest wait first, as the inbox answers them. */
export function longestWaitFirst(
  conversations: readonly ConversationView[],
): readonly ConversationView[] {
  return [...conversations].sort(
    (a, b) => Date.parse(a.lastMessageAt) - Date.parse(b.lastMessageAt),
  );
}

/** "Four waiting", or that nobody is; a "+" while more wait than were read. */
export function inboxTitle(waiting: number | null, isFloor = false): string {
  if (waiting === null) return "Inbox";
  if (waiting === 0) return "Nobody’s waiting";
  return isFloor ? `${waiting}+ waiting` : `${capitalised(countWord(waiting))} waiting`;
}

/** "Two are waiting for an answer", over the chats; nothing until it is known. */
export function waitingLine(waiting: number | null, isFloor = false): string | null {
  if (waiting === null) return null;
  if (waiting === 0) return "Nobody’s waiting for an answer";
  const count = isFloor ? `${waiting}+` : capitalised(countWord(waiting));
  return `${count} ${waiting === 1 ? "is" : "are"} waiting for an answer`;
}

/** When a chat nobody has taken counts as late, from the console's settings. */
export function lateRule(alertMinutes: number): string {
  const minutes = alertMinutes === 1 ? "a minute" : `${alertMinutes} minutes`;
  return `Late after ${minutes} with nobody on it`;
}

/** At the end of a row: how long the client has waited, or when it last moved. */
export function rowTime(conversation: ConversationView, now: Date): string {
  const waited = waitingMinutes(conversation, now);
  return waited === null ? lastActivity(conversation, now) : waitLabel(waited);
}

const inFull = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** "Waiting 12 minutes", over the open chat; nothing once the client waits for nobody. */
export function waitingFor(conversation: ConversationView, now: Date): string | null {
  const minutes = waitingMinutes(conversation, now);
  if (minutes === null) return null;
  if (minutes < 60) return `Waiting ${inFull(minutes, "minute")}`;
  const hours = Math.floor(minutes / 60);
  return `Waiting ${hours < 24 ? inFull(hours, "hour") : inFull(Math.floor(hours / 24), "day")}`;
}

/** What was said last; AMPM's own words say so. */
export function rowMessage({ lastMessage, subject }: ConversationView): string {
  if (!lastMessage) return subject;
  return lastMessage.senderType === "client" ? lastMessage.body : `AMPM: ${lastMessage.body}`;
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;

/** Who has taken it: "With Ritu", or that nobody has. */
export function ownerLabel({ assignee }: ConversationView): string {
  return assignee ? `With ${firstName(assignee.name)}` : "No owner";
}

/** Whose turn it is once it is no longer AMPM's; nothing while the client waits. */
export function settledLabel({ status }: ConversationView): string | null {
  if (status === "waiting_on_client") return "Answered";
  return status === "closed" ? "Closed" : null;
}
