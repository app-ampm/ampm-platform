import { describe, expect, it } from "vitest";

import { PHONE_CHANGES_AT_ONCE, phoneChange, phoneChangesRequest, recordOf } from "./phone-changes";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const AT = "2027-02-13T14:05:00.000Z";
const made = { id: id(1), projectId: id(2), happenedAt: AT };

describe("what a phone keeps of a change (D-413)", () => {
  const mark = { ...made, kind: "check_mark", recordId: id(3), seen: "pending" };

  it("is held to the same rules as its own page", () => {
    const body = { status: "blocked", blockedReason: "No power" };
    expect(phoneChange.parse({ ...mark, body })).toMatchObject({ body });
    expect(phoneChange.safeParse({ ...mark, body: { status: "blocked" } }).success).toBe(false);
    expect(phoneChange.safeParse({ ...mark, body, seen: undefined }).success).toBe(false);
    const cue = { ...made, kind: "cue_move", recordId: id(3), seen: "pending" };
    expect(phoneChange.safeParse({ ...cue, body: { status: "skipped" } }).success).toBe(false);
  });

  it("is of its record, or of what it reports", () => {
    const body = { status: "done" };
    expect(recordOf(phoneChange.parse({ ...mark, body }))).toBe(id(3));
    const report = {
      ...{ functionId: null, category: "venue", severity: "low" },
      ...{ title: "A light flickers", description: null, holder: null },
    };
    const reported = phoneChange.parse({ ...made, kind: "incident_report", body: report });
    expect(recordOf(reported)).toBe(id(1));
  });

  it("goes with others even where one of them can't be read", () => {
    const request = { madeBy: id(6), sentAt: AT, changes: [{ id: id(4), kind: "check_done" }] };
    expect(phoneChangesRequest.parse(request)).toEqual(request);
    const many = Array.from({ length: PHONE_CHANGES_AT_ONCE + 1 }, () => ({ id: id(5) }));
    expect(
      phoneChangesRequest.safeParse({ madeBy: id(6), sentAt: AT, changes: many }).success,
    ).toBe(false);
    expect(
      phoneChangesRequest.safeParse({ madeBy: id(6), sentAt: AT, changes: [{ kind: "x" }] })
        .success,
    ).toBe(false);
  });

  it("says whose it is, or it isn't taken at all", () => {
    const changes = [{ id: id(4), kind: "check_done" }];
    expect(phoneChangesRequest.safeParse({ sentAt: AT, changes }).success).toBe(false);
  });
});
