import {
  clockTime,
  relativeDay,
  type ChatMessageView,
  type ConversationStatus,
  type ConversationView,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/** The longest message the API takes (chatMessageSend). */
export const MESSAGE_MAX_LENGTH = 4000;
/** The longest subject the API takes (conversationCreate). */
export const SUBJECT_MAX_LENGTH = 255;

/** A conversation's state as the client reads it: AMPM's reply waits for them in gold. */
export function conversationChip(status: ConversationStatus): { label: string; tone: StatusTone } {
  if (status === "waiting_on_client") return { label: "AMPM replied", tone: "warning" };
  if (status === "closed") return { label: "Closed", tone: "neutral" };
  return { label: "Waiting for AMPM", tone: "info" };
}

/** The first name of whoever wrote, or AMPM for its system notes and an unnamed member of staff. */
function firstName(name: string | null): string {
  return name?.trim().split(/\s+/)[0] || "AMPM";
}

/** The list row's line under the subject: who wrote last and what ("Ritu: Saturday works…"). */
export function lastMessageLine(conversation: ConversationView): string {
  const last = conversation.lastMessage;
  if (!last) return "";
  const who = last.senderType === "client" ? "You" : firstName(conversation.assignee?.name ?? null);
  return `${who}: ${last.body}`;
}

/**
 * Under a bubble: the reader's own with whether the other side read it ("11:42 · Read"), the other
 * side's with who ("Ritu · 11:47"). Staff name their own side's too (`namesOwn`), since several of them
 * may write in one conversation ("Ritu · 11:42 · Read").
 */
export function messageMeta(message: ChatMessageView, namesOwn = false): string {
  const time = clockTime(message.createdAt);
  const receipt = `${time} · ${message.readAt ? "Read" : "Sent"}`;
  if (message.mine) return namesOwn ? `${firstName(message.senderName)} · ${receipt}` : receipt;
  return `${firstName(message.senderName)} · ${time}`;
}

/** What a screen reader says before a message. */
export function spokenSender(message: ChatMessageView, namesOwn = false): string {
  if (message.mine && !namesOwn) return "You said";
  return `${firstName(message.senderName)} said`;
}

/** One day of a thread, oldest first, under "Today", "Yesterday" or the date. */
export interface ThreadDay {
  readonly label: string;
  readonly messages: readonly ChatMessageView[];
}

/**
 * The thread as people read it: oldest at the top, by day. The API pages newest first, so the loaded
 * pages are turned around here.
 *
 * @example
 * threadDays(messages.items, new Date()); // [{ label: "Yesterday", messages: [...] }, { label: "Today", ... }]
 */
export function threadDays(
  newestFirst: readonly ChatMessageView[],
  now: Date,
): readonly ThreadDay[] {
  const days: { label: string; messages: ChatMessageView[] }[] = [];
  for (const message of [...newestFirst].reverse()) {
    const label = relativeDay(message.createdAt, now);
    const last = days[days.length - 1];
    if (last && last.label === label) last.messages.push(message);
    else days.push({ label, messages: [message] });
  }
  return days;
}

/** When the list row last moved: the time today, otherwise the day. */
export function lastActivity(conversation: ConversationView, now: Date): string {
  const day = relativeDay(conversation.lastMessageAt, now);
  return day === "Today" ? clockTime(conversation.lastMessageAt) : day;
}
