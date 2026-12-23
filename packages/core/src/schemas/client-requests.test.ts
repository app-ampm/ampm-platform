import { describe, expect, it } from "vitest";

import {
  CLIENT_REQUEST_TEXT_MAX,
  clientRequestCreate,
  clientRequestListQuery,
  clientRequestReply,
} from "./client-requests";

const ID = "018f4b1e-7c1a-7a3b-8a55-0f1d2c3b4a59";

const faults = (result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("asking for something", () => {
  const ask = { projectId: ID, requestType: "question", description: "  Is there parking? " };

  it("needs only the words and the kind, and stores the words without the space around them", () => {
    expect(clientRequestCreate.parse(ask)).toEqual({
      ...ask,
      description: "Is there parking?",
      topic: null,
      functionId: null,
    });
  });

  it("is about a function or a topic, never both", () => {
    const both = clientRequestCreate.safeParse({ ...ask, topic: "money", functionId: ID });
    expect(faults(both)).toEqual([["topic", "Choose one thing it is about"]]);
  });

  it.each(["", "   ", "x".repeat(CLIENT_REQUEST_TEXT_MAX + 1)])(
    "refuses no words, and a book",
    (w) => {
      expect(clientRequestCreate.safeParse({ ...ask, description: w }).success).toBe(false);
      expect(clientRequestReply.safeParse({ body: w }).success).toBe(false);
    },
  );

  it("takes no status, or anything else that is not the family's to say", () => {
    expect(clientRequestCreate.safeParse({ ...ask, status: "accepted" }).success).toBe(false);
    expect(clientRequestCreate.safeParse({ ...ask, title: "x" }).success).toBe(false);
  });
});

it("lists what is open unless it is asked for the rest", () => {
  expect(clientRequestListQuery.parse({})).toEqual({ limit: 50, state: "open" });
});
