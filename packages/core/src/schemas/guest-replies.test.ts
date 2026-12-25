import { describe, expect, it } from "vitest";

import { householdReplyRequest } from "./guest-replies";

const id = (last: number) => `0192f3a0-7d3e-7b1a-9c2f-${last.toString(16).padStart(12, "0")}`;
const yes = { guestId: id(1), functionId: id(2), status: "attending" };

const refused = (request: unknown): string[] => {
  const parsed = householdReplyRequest.safeParse(request);
  return parsed.success ? [] : parsed.error.issues.map(({ path }) => path.join("."));
};

describe("a household's reply, as the team writes it down (D-359)", () => {
  it("says how it was told, and at least one answer", () => {
    expect(refused({ channel: "phone", answers: [yes] })).toEqual([]);
    expect(refused({ channel: "phone", answers: [] })).toEqual(["answers"]);
    // A guest's own link is not something the team hears.
    expect(refused({ channel: "web", answers: [yes] })).toEqual(["channel"]);
  });

  it("has one answer for each guest and function", () => {
    const no = { ...yes, status: "not_attending" };
    expect(refused({ channel: "phone", answers: [yes, no] })).toEqual(["answers"]);
    expect(refused({ channel: "phone", answers: [yes, { ...no, functionId: id(3) }] })).toEqual([]);
  });
});
