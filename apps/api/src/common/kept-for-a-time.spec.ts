import { retentionPolicy } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { proposedThrough } from "./kept-for-a-time.js";

describe("when something is proposed to go (D-395)", () => {
  const today = "2027-03-09";

  it("is a week before its day, so that a yes can be in time", () => {
    expect(proposedThrough({ periods: retentionPolicy.parse({}), today }, 30)).toBe("2027-03-16");
    expect(proposedThrough({ periods: retentionPolicy.parse({}), today })).toBe("2027-03-16");
  });

  it("is never before it began to be kept, however early AMPM asks to hear of it", () => {
    const periods = retentionPolicy.parse({ identityDays: 3, proposeDaysBefore: 21 });
    // A guest who leaves in four days still needs their document tomorrow.
    expect(proposedThrough({ periods, today }, periods.identityDays)).toBe("2027-03-12");
  });
});
