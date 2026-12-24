import { describe, expect, it } from "vitest";

import {
  clientRequestCorrect,
  clientRequestMoveRequest,
  clientRequestWriteDown,
  conversationRequestCreate,
  staffClientRequestListQuery,
  wordsAskedFor,
} from "./staff-client-requests";

const ID = "018f4b1e-7c1a-7a3b-8a55-0f1d2c3b4a59";

const faults = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.error?.issues.map(({ path, message }) => [path.join("."), message]);

it("lists what waits on AMPM unless it is asked for something else", () => {
  expect(staffClientRequestListQuery.parse({})).toEqual({ limit: 50, view: "to_answer" });
  expect(staffClientRequestListQuery.safeParse({ view: "open" }).success).toBe(false);
});

describe("moving one", () => {
  it.each([
    ["clarification_requested", "Write what you need to know"],
    ["answered", "Write the answer"],
    ["accepted", "Write the answer"],
    ["rejected", "Say why it can’t be done"],
  ])("%s comes with its words", (status, message) => {
    expect(faults(clientRequestMoveRequest.safeParse({ status }))).toEqual([["message", message]]);
    expect(clientRequestMoveRequest.safeParse({ status, message: "Yes" }).success).toBe(true);
  });

  it.each(["under_review", "implemented", "closed"])("%s may be said without any", (status) => {
    expect(clientRequestMoveRequest.safeParse({ status }).success).toBe(true);
  });

  it("asks for the same words before it is sent as when it is", () => {
    expect(wordsAskedFor("rejected")).toBe("Say why it can’t be done");
    expect(wordsAskedFor("closed")).toBeNull();
  });

  it("neither sends one nor takes one back for a family", () => {
    for (const status of ["submitted", "withdrawn"]) {
      expect(clientRequestMoveRequest.safeParse({ status }).success).toBe(false);
    }
  });
});

describe("what a request is about", () => {
  const about = { requestType: "change_request", topic: "hotel", functionId: ID };
  const ONE = [["topic", "Choose one thing it is about"]];

  it("is one thing, whether it is put right, written down or made of a message", () => {
    expect(faults(clientRequestCorrect.safeParse({ ...about, title: "More shade" }))).toEqual(ONE);
    const written = { ...about, projectId: ID, askedByUserId: ID, description: "More shade" };
    expect(faults(clientRequestWriteDown.safeParse(written))).toEqual(ONE);
    expect(faults(conversationRequestCreate.safeParse({ ...about, messageId: ID }))).toEqual(ONE);
  });
});

it("takes no words for a client's message: what they wrote is what was asked", () => {
  const made = { messageId: ID, requestType: "question" };
  expect(conversationRequestCreate.parse(made)).toEqual({ ...made, topic: null, functionId: null });
  expect(conversationRequestCreate.safeParse({ ...made, description: "x" }).success).toBe(false);
});
