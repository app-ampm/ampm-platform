import { describe, expect, it } from "vitest";

import { closingPolicy } from "./closing-list";
import { ARCHIVING_REASON_MAX, archivingReason } from "./wedding-archiving";

describe("what becomes of a closed wedding (D-429)", () => {
  it("starts with AMPM's three months, two weeks' notice and thirty days more", () => {
    expect(closingPolicy.parse({})).toEqual({ readMonths: 3, remindDays: 14, againDays: 30 });
    // A family that reads it for one month is told within that month.
    expect(closingPolicy.safeParse({ readMonths: 1, remindDays: 29 }).success).toBe(false);
  });

  it("asks why, in a line", () => {
    expect(archivingReason.parse({ reason: "  Their lawyer asked " }).reason).toBe(
      "Their lawyer asked",
    );
    expect(archivingReason.safeParse({ reason: "  " }).success).toBe(false);
    const long = "a".repeat(ARCHIVING_REASON_MAX + 1);
    expect(archivingReason.safeParse({ reason: long }).success).toBe(false);
  });
});
