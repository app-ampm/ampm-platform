import { answered, APPROVAL, DECIDED, YOU } from "./approvals.fixtures";
import { decidedChip, decidedLine, decidedWords, versionStory } from "./decided.format";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const you = YOU.id;
const plain = (words: string | null): string | undefined => words?.replaceAll("\u00A0", " ");
const NO = answered({ approver: YOU, decision: "rejected", comment: "Too far for the elders" });
const CHANGES = answered({ decision: "revision_requested", comment: "Ten rooms fewer" });

describe("what became of an approval", () => {
  it("says who said yes or no, and that changes were asked for", () => {
    expect(decidedChip(DECIDED, you)).toEqual({ label: "Kabir said yes", tone: "success" });
    expect(decidedChip({ ...DECIDED, status: "rejected", answers: [NO] }, you)).toEqual({
      label: "You said no",
      tone: "neutral",
      icon: "x",
    });
    const changed = { ...DECIDED, status: "revision_requested" as const, answers: [CHANGES] };
    expect(decidedChip(changed, you).label).toBe("Changes asked");
    expect(plain(decidedLine(changed, you, NOW))).toBe(
      "Kabir asked for changes on 21 December. Version 3 is coming.",
    );
    expect(decidedWords(changed)).toBe("Ten rooms fewer");
  });

  it("says whom AMPM wrote it down for, and that a newer version took its place", () => {
    const byHand = { ...DECIDED, answers: [answered({ recordedByAmpm: true })] };
    expect(plain(decidedLine(byHand, you, NOW))).toBe("21 December. AMPM wrote it down for Kabir.");
    expect(plain(decidedLine(DECIDED, you, NOW))).toBe("21 December");
    const replaced = { ...DECIDED, status: "superseded" as const };
    expect(decidedChip(replaced, you).label).toBe("Replaced");
    expect(decidedLine(replaced, you, NOW)).toBe("A newer version took its place.");
  });

  it("tells a version's story by its last answer, and nothing before one", () => {
    expect(plain(versionStory(DECIDED, you, NOW))).toBe("Kabir said yes on 21 December");
    expect(versionStory(APPROVAL, you, NOW)).toBeNull();
  });
});
