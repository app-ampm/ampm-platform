import { RETENTION_KEEP_DAYS, type RetentionAnswered, type RetentionProposal } from "@ampm/core";

import {
  clearedWords,
  keptWords,
  KEEP_SPAN_DAYS,
  KEEP_SPANS,
  proposalEffect,
  proposalLine,
} from "./proposals.format";

const answered = (...outcomes: RetentionAnswered["outcome"][]): RetentionAnswered[] =>
  outcomes.map((outcome, at) => ({ id: `p${at}`, outcome, count: 1 }));

describe("what an answer did", () => {
  it("counts what went, and says what was no longer due", () => {
    expect(clearedWords(answered("cleared", "cleared"))).toEqual({
      ...{ title: "Deleted 2", tone: "success" },
    });
    expect(clearedWords(answered("cleared", "skipped")).description).toBe("1 was no longer due.");
    expect(keptWords(answered("kept", "skipped", "skipped"))).toMatchObject({
      ...{ title: "1 kept longer", description: "2 were no longer due." },
    });
  });

  it("says that a yes is kept where something is left", () => {
    expect(clearedWords(answered("cleared", "failed", "skipped"))).toEqual({
      title: "Deleted 1 of 3",
      description:
        "1 isn’t all gone yet. Your yes is kept, and we try again every night. 1 was no longer due.",
      tone: "warning",
    });
  });

  it("offers every span the server takes", () => {
    expect(KEEP_SPANS.map((span) => KEEP_SPAN_DAYS[span])).toEqual([...RETENTION_KEEP_DAYS]);
  });
});

describe("what a wedding's guests hold", () => {
  const guests = (count: number) =>
    ({
      kind: "guests",
      count,
      goesOn: "2027-03-01",
      isLate: false,
      kept: null,
    }) as RetentionProposal;

  it("counts them, and says so when only what we wrote is left", () => {
    expect(proposalLine(guests(1))).toBe("1 guest. Due by 1 March 2027");
    expect(proposalLine(guests(240))).toBe("240 guests. Due by 1 March 2027");
    expect(proposalLine(guests(0))).toBe(
      "No guests left, only what we wrote about them. Due by 1 March 2027",
    );
  });

  it("names the notes and photos that go with the last of them", () => {
    expect(proposalEffect("guests")).toContain("our notes and photos of what went wrong");
  });
});
