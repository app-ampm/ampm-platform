import { z } from "zod";

import { clientAccountStatus } from "./accounts.js";
import { isoDateTime, uuid } from "./common.js";
import { conversationView } from "./chat.js";
import { hotelEnquiryCreateRequest, hotelEnquiryStatus } from "./consultancy.js";
import { subscriptionStatus } from "./subscriptions.js";

/*
 * The staff chat console (TW-98, W4 slice 4d, D-223): its canned replies and the wait that marks an
 * unassigned conversation, from configuration `chat.console`, and the client panel beside a thread.
 */

/** One canned reply: the short name the composer lists, and the text it puts in the draft. */
export const cannedReply = z
  .object({
    title: z.string().trim().min(1).max(60),
    body: z.string().trim().min(1).max(4000),
  })
  .strict();
export type CannedReply = z.infer<typeof cannedReply>;

/**
 * Configuration `chat.console`: the replies the console offers, and after how many minutes a
 * conversation nobody holds, still waiting for AMPM, is highlighted in the queue (TW-98 "States").
 */
export const chatConsolePolicy = z
  .object({
    cannedReplies: z.array(cannedReply).max(40).default([]),
    unassignedAlertMinutes: z.number().int().min(1).max(1440).default(15),
  })
  .strict();
export type ChatConsolePolicy = z.infer<typeof chatConsolePolicy>;

/** The code's baseline for `chat.console`: a few general replies; the Super Admin edits the list. */
export const CHAT_CONSOLE_BASELINE: ChatConsolePolicy = {
  cannedReplies: [
    {
      title: "On it",
      body: "Thank you for your message. I am looking into this now and will come back to you shortly.",
    },
    {
      title: "Checking with the hotel",
      body: "Let me check this with the hotel and come back to you with their answer.",
    },
    {
      title: "Ask for dates",
      body: "Could you share your preferred dates and the approximate number of guests?",
    },
    {
      title: "Make it a request",
      body: "Anything that changes your plan needs a formal request rather than a chat. I will help you raise one.",
    },
  ],
  unassignedAlertMinutes: 15,
};

/** What the console reads of it: the same shape, for the staff who reach live chat. */
export const chatConsoleView = chatConsolePolicy;
export type ChatConsoleView = ChatConsolePolicy;

const calendarDate = z.iso.date();

/**
 * The client panel beside a thread (TW-98 "the client's recent requests and enquiries in the side
 * panel"): the account, its latest subscription and its latest hotel enquiries, and the hotel the
 * conversation is about. Names, states and dates only: no amounts, contacts or internal notes.
 */
export const conversationContextView = z
  .object({
    account: z.object({ id: uuid, name: z.string(), status: clientAccountStatus }).strict(),
    subscription: z
      .object({ planName: z.string(), status: subscriptionStatus, endsAt: isoDateTime.nullable() })
      .strict()
      .nullable(),
    enquiries: z.array(
      z
        .object({
          id: uuid,
          hotelName: z.string(),
          status: hotelEnquiryStatus,
          dateFrom: calendarDate,
          dateTo: calendarDate,
        })
        .strict(),
    ),
    hotel: z.object({ id: uuid, name: z.string() }).strict().nullable(),
  })
  .strict();
export type ConversationContextView = z.infer<typeof conversationContextView>;

/**
 * Staff turn a client's message into a hotel-assistance enquiry (W4 slice 4e, D-225): the message it
 * comes from (its sender becomes the enquiry's requester) and the enquiry as the client would ask it
 * (CP-07's fields). The hotel must be the conversation's when it is about one.
 */
export const conversationEnquiryRequest = z
  .object({ messageId: uuid, enquiry: hotelEnquiryCreateRequest })
  .strict();
export type ConversationEnquiryRequest = z.infer<typeof conversationEnquiryRequest>;

/** The enquiry raised (or the open one the account already had for that hotel) and the conversation. */
export const conversationEnquiryResponse = z
  .object({ enquiryId: uuid, existing: z.boolean(), conversation: conversationView })
  .strict();
export type ConversationEnquiryResponse = z.infer<typeof conversationEnquiryResponse>;
