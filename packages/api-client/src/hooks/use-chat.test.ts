import { describe, expect, it } from "vitest";

import { conversationPath, conversationsPath } from "./use-chat";

describe("the chat paths", () => {
  it("leave the list's defaults out and carry the filters a staff queue sets", () => {
    expect(conversationsPath({})).toBe("/chat/conversations");
    expect(conversationsPath({ status: "all", q: "a & b" })).toBe(
      "/chat/conversations?status=all&q=a+%26+b",
    );
    expect(conversationsPath({ status: "closed", assignee: "me", cursor: "abc" })).toBe(
      "/chat/conversations?status=closed&assignee=me&cursor=abc",
    );
  });

  it("address one conversation and what is under it", () => {
    expect(conversationPath("c1", "/messages")).toBe("/chat/conversations/c1/messages");
    expect(conversationPath("a/b")).toBe("/chat/conversations/a%2Fb");
  });
});
