import type { Href } from "expo-router";

import {
  capitalised,
  countWord,
  type ConversationView,
  type HotelEnquiryStaffView,
  type StaffClientRequest,
} from "@ampm/core";
import type { IconName } from "@ampm/ui";

import { isOverdue, rowMessage, waitLabel } from "@/features/chat-console/console.format";
import {
  enquiryClientTitle,
  holderName,
} from "@/features/consultancy-admin/consultancy-admin.format";
import { stayLine } from "@/features/consultancy-admin/enquiry-signal";
import { firstNameOf, teamRequestHref } from "@/features/wedding-requests/queue.format";
import { FROM_INBOX } from "@/navigation/from-inbox";

/*
 * What waits for AMPM, of every kind, as one row each (docs/planning/team-dashboard-plan.md §4). Pure: the clock and
 * the reader are passed in.
 */

export type InboxKind = "chat" | "enquiry" | "request";

export interface InboxItem {
  readonly key: string;
  readonly kind: InboxKind;
  /** Whose it is: a client, or a wedding. */
  readonly who: string;
  /** What they said or asked. */
  readonly line: string;
  /** Who at AMPM has it: "You", a first name, or null while nobody does. */
  readonly holder: string | null;
  /** When they wrote or asked. */
  readonly since: string;
  /** Past the minutes the chat's rules set. AMPM has set none for an enquiry or a request, so those never are. */
  readonly isLate: boolean;
  /** Whether the reader may answer it: Sales and Finance read the enquiries that the hotel team answers. */
  readonly canAnswer: boolean;
  readonly href: Href;
}

interface KindWords {
  readonly label: string;
  /** More of them, in a sentence. */
  readonly many: string;
  readonly icon: IconName;
}

export const KINDS: Readonly<Record<InboxKind, KindWords>> = {
  chat: { label: "Chat", many: "chats", icon: "message" },
  enquiry: { label: "Enquiry", many: "enquiries", icon: "clipboard" },
  request: { label: "Request", many: "families’ requests", icon: "heart" },
};

/** The reader's own is "You"; anyone else goes by their first name. */
function heldBy(
  id: string | null | undefined,
  name: string | null | undefined,
  readerId: string | undefined,
): string | null {
  if (!id) return null;
  if (id === readerId) return "You";
  return name ? firstNameOf(name) : "Someone";
}

export interface Reading {
  readonly now: Date;
  readonly readerId: string | undefined;
  readonly canAnswer: boolean;
}

/** A client who wrote in the chat; late once nobody has taken it for the minutes the rules set. */
export function chatItem(
  chat: ConversationView,
  { now, readerId, canAnswer, alertMinutes }: Reading & { readonly alertMinutes: number },
): InboxItem {
  return {
    key: `chat-${chat.id}`,
    kind: "chat",
    who: chat.accountName,
    line: rowMessage(chat),
    holder: heldBy(chat.assignee?.id, chat.assignee?.name, readerId),
    since: chat.lastMessageAt,
    isLate: isOverdue(chat, now, alertMinutes),
    canAnswer,
    href: { pathname: "/chat/[id]", params: { id: chat.id, from: FROM_INBOX } },
  };
}

/** A client's enquiry nobody has moved on, or one a hotel has answered; they wait since they sent it. */
export function enquiryItem(
  enquiry: HotelEnquiryStaffView,
  { readerId, canAnswer }: Pick<Reading, "readerId" | "canAnswer">,
): InboxItem {
  const hotel = enquiry.hotelName ?? "A hotel";
  const isAnswered = enquiry.status === "response_received";
  return {
    key: `enquiry-${enquiry.id}`,
    kind: "enquiry",
    who: enquiryClientTitle(enquiry),
    line: isAnswered ? `${hotel} has answered` : `${hotel}, ${stayLine(enquiry)}`,
    holder: heldBy(enquiry.assignedUserId, holderName(enquiry), readerId),
    since: enquiry.submittedAt ?? enquiry.createdAt,
    isLate: false,
    canAnswer,
    href: `/enquiries/${enquiry.id}?stage=waiting&from=${FROM_INBOX}`,
  };
}

/** What a family asked about its wedding; the reader is shown only what is theirs to answer. */
export function requestItem(
  request: StaffClientRequest,
  { readerId }: Pick<Reading, "readerId">,
): InboxItem {
  return {
    key: `request-${request.id}`,
    kind: "request",
    who: request.wedding.name,
    line: request.title,
    holder: heldBy(request.takenBy?.id, request.takenBy?.name, readerId),
    since: request.askedAt,
    isLate: false,
    canAnswer: true,
    href: teamRequestHref(request.id),
  };
}

/** The longest wait first, whatever its kind. */
export function longestFirst(items: readonly InboxItem[]): readonly InboxItem[] {
  return [...items].sort((a, b) => Date.parse(a.since) - Date.parse(b.since));
}

/** "41 min", "26 h", "4 d". */
export function waitedFor({ since }: Pick<InboxItem, "since">, now: Date): string {
  const minutes = Math.floor((now.getTime() - Date.parse(since)) / 60_000);
  return waitLabel(Math.max(0, minutes));
}

/** "Enquiry, with Sonal", "Chat, with you", "Request, nobody yet". */
export function kindAndHolder({ kind, holder }: Pick<InboxItem, "kind" | "holder">): string {
  const has = holder === null ? "nobody yet" : `with ${holder === "You" ? "you" : holder}`;
  return `${KINDS[kind].label}, ${has}`;
}

/** A row read as one sentence. */
export function inboxSpoken(item: InboxItem, now: Date): string {
  const waited = `${item.isLate ? "Late, waiting" : "Waiting"} ${waitedFor(item, now)}`;
  return [item.who, item.line, kindAndHolder(item), waited].join(". ");
}

/** "chats, enquiries and families’ requests". */
function listed(words: readonly string[]): string {
  const last = words.at(-1) ?? "";
  return words.length < 2 ? last : `${words.slice(0, -1).join(", ")} and ${last}`;
}

/** Under the title: what is late, or what the list holds. */
export function inboxSubtitle(kinds: readonly InboxKind[], late: number): string {
  if (late > 0) {
    return `${capitalised(countWord(late))} ${late === 1 ? "chat is" : "chats are"} late`;
  }
  return `${capitalised(listed(kinds.map((kind) => KINDS[kind].many)))}, the longest wait first`;
}
