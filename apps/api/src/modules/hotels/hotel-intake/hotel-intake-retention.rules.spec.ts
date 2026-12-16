import { describe, expect, it } from "vitest";

import { masksPeople, purgedFiles, retentionCutoff } from "./hotel-intake-retention.rules.js";

describe("the retention rules (Slice 14c)", () => {
  it("counts the period back by the calendar, the 31st falling back to a short month's last day", () => {
    const now = new Date("2027-12-16T05:00:00.000Z");
    expect(retentionCutoff("traces", now).toISOString()).toBe("2026-12-16T05:00:00.000Z");
    expect(retentionCutoff("merged_contributors", now).toISOString()).toBe(
      "2025-12-16T05:00:00.000Z",
    );
    const leap = new Date("2029-03-31T00:00:00.000Z");
    expect(retentionCutoff("traces", leap).toISOString()).toBe("2028-03-31T00:00:00.000Z");
    const shortMonth = new Date("2027-05-31T00:00:00.000Z");
    expect(retentionCutoff("declined_files", shortMonth).toISOString()).toBe(
      "2026-05-31T00:00:00.000Z",
    );
    expect(retentionCutoff("traces", new Date("2027-02-28T00:00:00.000Z")).getUTCDate()).toBe(28);
  });

  it("masks people only where the plan says, and purges files only for closed requests and declined files", () => {
    expect(masksPeople("traces")).toBe(false);
    expect(masksPeople("declined_files")).toBe(false);
    expect(masksPeople("merged_contributors")).toBe(true);
    const cutoff = new Date("2026-01-01T00:00:00.000Z");
    expect(purgedFiles("traces", cutoff)).toBeNull();
    expect(purgedFiles("declined_files", cutoff)).toMatchObject({ declinedAt: { lte: cutoff } });
    expect(purgedFiles("closed_requests", cutoff)).toMatchObject({ adoptedAt: null });
  });
});
