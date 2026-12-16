import { candidateFixture, SECOND_REQUEST_ID } from "./hotel-intake-admin.test-utils";
import {
  approvalText,
  candidateClears,
  retentionEffect,
  retentionGroups,
} from "./retention.format";

describe("retention.format", () => {
  it("groups candidates in the contract's order, leaving out empty categories", () => {
    const merged = candidateFixture({ category: "merged_contributors", people: 2, traces: 0 });
    const traces = candidateFixture({ requestId: SECOND_REQUEST_ID });
    const groups = retentionGroups([merged, traces]);
    expect(groups.map((group) => group.category)).toEqual(["traces", "merged_contributors"]);
    expect(groups[1]?.candidates).toEqual([merged]);
  });

  it("says what a candidate would clear, zeros left out, and the category's period", () => {
    expect(candidateClears({ people: 1, files: 2, traces: 0 })).toBe("1 person · 2 files");
    expect(candidateClears({ people: 0, files: 0, traces: 0 })).toBe("Nothing left to clear");
    expect(retentionEffect("merged_contributors")).toMatch(/After 24 months\.$/);
  });

  it("says what an approval did, counting the skipped", () => {
    const applied = { requestId: "a", outcome: "applied" as const, people: 1, files: 0, traces: 0 };
    const skipped = { ...applied, requestId: "b", outcome: "skipped" as const };
    expect(approvalText([applied])).toBe("Applied to 1 request");
    expect(approvalText([applied, skipped])).toBe("Applied to 1 request; 1 was no longer due");
  });
});
