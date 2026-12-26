import { RETENTION_KEEP_DAYS, type RetentionAnswered } from "@ampm/core";

import { clearedWords, keptWords, KEEP_SPAN_DAYS, KEEP_SPANS } from "./proposals.format";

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
