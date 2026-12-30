import type { Href } from "expo-router";

import {
  capitalised,
  countWord,
  type ConversationListQuery,
  type ConversationView,
} from "@ampm/core";

import { lastActivity } from "@/features/chat/chat.format";

/**
 * The inbox's views (Admin-Inbox), kept in the address as `view` so they hold while conversations open
 * beside the queue and survive a refresh: the clients waiting for AMPM, the reader's own chats, the ones
 * nobody has taken, every open one, and the closed ones.
 */
export type ConsoleView = "waiting" | "mine" | "unassigned" | "active" | "closed";

export const CONSOLE_VIEWS: ReadonlyArray<{ readonly value: ConsoleView; readonly label: string }> =
  [
    { value: "waiting", label: "Waiting" },
    { value: "mine", label: "Mine" },
    { value: "unassigned", label: "No owner" },
    { value: "active", label: "Everyone" },
    { value: "closed", label: "Closed" },
  ];

type Param = string | string[] | undefined;

/** The `view` search param, or "waiting" for none or one this screen does not know. */
export function parseConsoleView(value: Param): ConsoleView {
  const text = Array.isArray(value) ? value[0] : value;
  return CONSOLE_VIEWS.find((view) => view.value === text)?.value ?? "waiting";
}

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

/** The `q` search param: whom the queue is searched for, or "" for nobody. */
export function parseWords(value: Param): string {
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim().slice(0, 100);
}

/** The inbox, or a conversation in it, with the view and the search carried along: `/chat/abc?view=mine`. */
export function consoleHref(view: ConsoleView, id?: string, words = ""): Href {
  const params = { ...(view === "waiting" ? {} : { view }), ...(words ? { q: words } : {}) };
  return id ? { pathname: "/chat/[id]", params: { id, ...params } } : { pathname: "/chat", params };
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
