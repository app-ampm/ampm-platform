import { describe, expect, it } from "vitest";

import { chatMessageSend, conversationCreate, conversationListQuery } from "./chat";

const HOTEL = "018f0000-0000-7000-8000-000000000001";
const ENQUIRY = "018f0000-0000-7000-8000-000000000002";

describe("conversationCreate", () => {
  it("opens a conversation with its first message, about one hotel at most", () => {
    expect(conversationCreate.safeParse({ subject: "Dates", body: "Is March free?" }).success).toBe(
      true,
    );
    expect(
      conversationCreate.safeParse({ subject: "Rooms", body: "How many?", hotelId: HOTEL }).success,
    ).toBe(true);
    const both = { subject: "x", body: "y", hotelId: HOTEL, hotelEnquiryId: ENQUIRY };
    expect(conversationCreate.safeParse(both).success).toBe(false);
    expect(conversationCreate.safeParse({ subject: "", body: "y" }).success).toBe(false);
  });

  it("takes the account staff write to", () => {
    expect(
      conversationCreate.safeParse({ subject: "x", body: "y", accountId: HOTEL }).success,
    ).toBe(true);
  });
});

describe("chatMessageSend", () => {
  it("takes 1 to 4,000 characters", () => {
    expect(chatMessageSend.safeParse({ body: "Hello" }).success).toBe(true);
    expect(chatMessageSend.safeParse({ body: "" }).success).toBe(false);
    expect(chatMessageSend.safeParse({ body: "a".repeat(4001) }).success).toBe(false);
  });
});

describe("conversationListQuery", () => {
  it("defaults to the conversations still active, and takes me, none or a colleague", () => {
    expect(conversationListQuery.parse({})).toEqual({ status: "active", limit: 30 });
    expect(conversationListQuery.safeParse({ assignee: "me" }).success).toBe(true);
    expect(conversationListQuery.safeParse({ assignee: HOTEL }).success).toBe(true);
    expect(conversationListQuery.safeParse({ assignee: "someone" }).success).toBe(false);
  });
});
