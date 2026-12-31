import {
  clockTime,
  formatShortDay,
  relativeDay,
  type ChatMessageView,
  type ConversationStatus,
  type ConversationView,
} from "@ampm/core";

/** What the chat is called in the menu and on its own pages. */
export const CHAT_TITLE = "Messages";
export const CHAT_SUBTITLE = "Someone at AMPM answers here";

/** The longest message the API takes (chatMessageSend). */
export const MESSAGE_MAX_LENGTH = 4000;
/** The longest subject the API takes (conversationCreate). */
export const SUBJECT_MAX_LENGTH = 255;

/** Whose turn it is, in words: read out with a conversation in the list. */
export function conversationState(status: ConversationStatus): string {
  if (status === "waiting_on_client") return "AMPM replied";
  return status === "closed" ? "Closed" : "Waiting for AMPM";
}

/** What the empty field says: "Message Hema" on a phone, "Write a message" at a desk. */
export function composerPlaceholder(
  conversation: ConversationView | undefined,
  isWide: boolean,
): string {
  return isWide ? "Write a message" : `Message ${firstName(conversation?.assignee?.name ?? null)}`;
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
 * Under a bubble: who and when, and after the reader's own whether the other side read it ("You, 11:42, read"; "Ritu,
 * 11:47"). Staff name whoever of their side wrote (`namesOwn`), since several of them may write in one conversation
 * ("Ritu, 11:42, read").
 */
export function messageMeta(message: ChatMessageView, namesOwn = false): string {
  const time = clockTime(message.createdAt);
  if (!message.mine) return `${firstName(message.senderName)}, ${time}`;
  const writer = namesOwn ? firstName(message.senderName) : "You";
  return `${writer}, ${time}, ${message.readAt ? "read" : "sent"}`;
}

/** Whoever at AMPM is answering, or AMPM until someone has taken the conversation. */
export function answeringName(conversation: ConversationView | undefined): string {
  return conversation?.assignee?.name ?? "AMPM";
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
  if (day === "Today") return clockTime(conversation.lastMessageAt);
  return day === "Yesterday" ? day : formatShortDay(conversation.lastMessageAt, now);
}
