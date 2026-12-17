import type { Href } from "expo-router";

import type { ConversationListQuery, ConversationView } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/**
 * The console's queue views (TW-98), kept in the address as `view` so they hold while conversations
 * open beside the queue and survive a refresh: every live conversation, the reader's own, the ones
 * nobody holds, and the closed ones.
 */
export type ConsoleView = "active" | "mine" | "unassigned" | "closed";

export const CONSOLE_VIEWS: ReadonlyArray<{ readonly value: ConsoleView; readonly label: string }> =
  [
    { value: "active", label: "All open" },
    { value: "mine", label: "Mine" },
    { value: "unassigned", label: "Unassigned" },
    { value: "closed", label: "Closed" },
  ];

type Param = string | string[] | undefined;

/** The `view` search param, or "active" for none or one this screen does not know. */
export function parseConsoleView(value: Param): ConsoleView {
  const text = Array.isArray(value) ? value[0] : value;
  return CONSOLE_VIEWS.find((view) => view.value === text)?.value ?? "active";
}

/** What the API is asked for a view. */
export function viewQuery(view: ConsoleView): Partial<ConversationListQuery> {
  if (view === "mine") return { status: "active", assignee: "me" };
  if (view === "unassigned") return { status: "active", assignee: "none" };
  if (view === "closed") return { status: "closed" };
  return { status: "active" };
}

/** The console's page, or a conversation in it, with the view carried along: `/chat/abc?view=mine`. */
export function consoleHref(view: ConsoleView, id?: string): Href {
  const params = view === "active" ? {} : { view };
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

/** Nobody holds it and the client has waited at least the configured minutes (TW-98 "States"). */
export function isOverdue(
  conversation: ConversationView,
  now: Date,
  alertMinutes: number,
): boolean {
  const waited = waitingMinutes(conversation, now);
  return conversation.assignee === null && waited !== null && waited >= alertMinutes;
}

/** A queue row's state as staff read it: overdue in gold, waiting for a reply, with the client, closed. */
export function queueChip(
  conversation: ConversationView,
  now: Date,
  alertMinutes: number,
): { label: string; tone: StatusTone } {
  const waited = waitingMinutes(conversation, now);
  if (waited !== null && isOverdue(conversation, now, alertMinutes)) {
    return { label: `Unanswered ${waitLabel(waited)}`, tone: "danger" };
  }
  if (waited !== null) return { label: `Waiting ${waitLabel(waited)}`, tone: "warning" };
  if (conversation.status === "waiting_on_client")
    return { label: "With the client", tone: "info" };
  if (conversation.status === "closed") return { label: "Closed", tone: "neutral" };
  return { label: "Needs a reply", tone: "warning" };
}

/** Who holds the conversation, as the row and the thread say it. */
export function holderLabel(conversation: ConversationView): string {
  return conversation.assignee ? conversation.assignee.name : "Unassigned";
}
