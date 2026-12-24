import { RequestMethod } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { controllerRoutes } from "../../policy/testing/controller-routes.js";

/*
 * AC-37.3: no approval is recorded by a chat. An approval, a decision on a hotel's proposal and a yes or no to a
 * change each have a route of their own, where the person who decides is checked. This is everything a chat can
 * change; whatever is added here has to be none of those.
 */
const CHAT_CHANGES = [
  "assign",
  "close",
  "open",
  "read",
  "send",
  // Makes a request of a message, for the team to answer elsewhere (AC-37.2).
  "make",
  // Raises a hotel enquiry from a message, which starts at its first step.
  "raiseEnquiry",
];

describe("what a chat can change (AC-37.3)", () => {
  it("is the conversation itself, and what is only begun from it", () => {
    const changes = controllerRoutes()
      .filter(({ file, method }) => file.includes("/chat/") && method !== RequestMethod.GET)
      .map(({ handler }) => handler);
    expect(changes.sort()).toEqual([...CHAT_CHANGES].sort());
  });
});
