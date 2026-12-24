import { describe, expect, it } from "vitest";

import { notWaiting, statusAfter } from "./approval-answers.service.js";

describe("statusAfter (AM-7, AC-09.3)", () => {
  it("counts each yes up to the number that is needed", () => {
    expect(statusAfter("approved", 0, 1)).toBe("approved");
    expect(statusAfter("approved", 0, 2)).toBe("submitted");
    expect(statusAfter("approved", 1, 2)).toBe("approved");
  });

  it("settles at once on a no or on changes, whoever said yes before", () => {
    expect(statusAfter("rejected", 1, 2)).toBe("rejected");
    expect(statusAfter("revision_requested", 1, 2)).toBe("revision_requested");
  });
});

describe("notWaiting", () => {
  const words = (status: "approved" | "superseded", supersededByApprovalId: string | null) =>
    notWaiting({ status, supersededByApprovalId }).message;

  it("says why there is nothing to answer", () => {
    expect(words("approved", null)).toContain("answered already");
    expect(words("superseded", "a-2")).toContain("newer version");
    expect(words("superseded", null)).toContain("no longer waiting");
  });
});
