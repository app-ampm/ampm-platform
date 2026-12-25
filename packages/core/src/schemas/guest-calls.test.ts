import { describe, expect, it } from "vitest";

import { guestCallRequest, homesToCallQuery, type GuestCallInput } from "./guest-calls";
import { guestRemindersPolicy, guestRemindersRequest } from "./guest-reminders";

const ID = "018f0000-0000-7000-8000-000000000001";
const ANSWER = { guestId: ID, functionId: ID, status: "attending" } as const;
const faults = (request: GuestCallInput): string[] =>
  guestCallRequest.safeParse(request).error?.issues.map(({ path }) => path.join(".")) ?? [];

describe("a call written down (D-375)", () => {
  it("needs no more than what came of it", () => {
    expect(guestCallRequest.parse({ outcome: "no_answer" })).toEqual({
      outcome: "no_answer",
      answers: [],
      note: null,
      callAgainOn: null,
    });
    expect(guestCallRequest.parse({ outcome: "answered", note: "  " }).note).toBeNull();
  });

  it("has answers only from somebody who answered", () => {
    expect(faults({ outcome: "answered", answers: [ANSWER] })).toEqual([]);
    expect(faults({ outcome: "wrong_number", answers: [ANSWER] })).toEqual(["answers"]);
    expect(faults({ outcome: "answered", answers: [ANSWER, ANSWER] })).not.toEqual([]);
  });

  it("says on which day to call again when they ask for one, and never for a wrong number", () => {
    expect(faults({ outcome: "call_back" })).toEqual(["callAgainOn"]);
    expect(faults({ outcome: "call_back", callAgainOn: "2026-11-14" })).toEqual([]);
    expect(faults({ outcome: "answered", callAgainOn: "2026-11-14" })).toEqual([]);
    expect(faults({ outcome: "wrong_number", callAgainOn: "2026-11-14" })).toEqual(["callAgainOn"]);
  });

  it("asks for whom to call now, a page at a time", () => {
    expect(homesToCallQuery.parse({})).toMatchObject({ show: "now" });
    expect(homesToCallQuery.safeParse({ show: "all" }).success).toBe(false);
  });
});

describe("the reminders that go by themselves (D-375)", () => {
  it("go on day 7 and 14 unless AMPM sets something else, and a call follows two days later", () => {
    expect(guestRemindersPolicy.parse({})).toEqual({ everyDays: 7, times: 2, callAfterDays: 2 });
    expect(guestRemindersPolicy.safeParse({ everyDays: 0 }).success).toBe(false);
  });

  it("are off with no invitation, and then have none for Hindi either", () => {
    expect(guestRemindersRequest.parse({ invitationId: null })).toEqual({
      invitationId: null,
      hindiInvitationId: null,
      othersRead: null,
    });
    const onlyHindi = { invitationId: null, hindiInvitationId: ID };
    expect(guestRemindersRequest.safeParse(onlyHindi).success).toBe(false);
  });
});
