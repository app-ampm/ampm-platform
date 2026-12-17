import type { ChatMessageView, ConversationView } from "@ampm/core";

export const CONVERSATION_ID = "018f0000-0000-7000-8000-0000000000c1";
export const ENQUIRY_ID = "018f0000-0000-7000-8000-0000000000e1";

/** A conversation AMPM answered, dated now so it reads as today whatever day the test runs. */
export function conversation(overrides: Partial<ConversationView> = {}): ConversationView {
  const now = new Date().toISOString();
  return {
    id: CONVERSATION_ID,
    accountId: "018f0000-0000-7000-8000-0000000000a1",
    accountName: "Mehra family",
    projectId: null,
    topic: "general",
    hotelId: null,
    hotelEnquiryId: null,
    subject: "Menu tasting",
    status: "waiting_on_client",
    assignee: { id: "018f0000-0000-7000-8000-0000000000d1", name: "Ritu Kapoor" },
    lastMessage: { senderType: "staff", body: "Saturday works.", createdAt: now },
    lastMessageAt: now,
    unreadCount: 1,
    closedAt: null,
    createdAt: now,
    ...overrides,
  };
}

/** A message in the conversation, by default AMPM's unread reply. */
export function chatMessage(overrides: Partial<ChatMessageView> = {}): ChatMessageView {
  return {
    id: "018f0000-0000-7000-8000-0000000000b2",
    conversationId: CONVERSATION_ID,
    senderType: "staff",
    senderName: "Ritu Kapoor",
    mine: false,
    body: "Saturday works.",
    readAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}
