import type { DesignVersion } from "@ampm/core";

import {
  designChip,
  designLine,
  designSpoken,
  designsStanding,
  unansweredWords,
} from "./designs.format";
import { shareBlocker } from "./share-blocker";
import {
  AGREED,
  answered,
  AWAY,
  DRAFTED,
  EVERY,
  listed,
  NOT_STARTED,
  pictureFixture,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-designs.test-utils";

/* What the team reads about a wedding's designs (TW-40, D-336). */

const NOW = new Date("2026-11-06T06:30:00.000Z");
const said = (status: DesignVersion["status"], comment?: string) =>
  versionFixture(answered(status, comment ?? null));

describe("a design on its card", () => {
  it.each([
    [WITH_FAMILY, "With the family", "Shared 6 Nov. They have until 13 Nov."],
    [AGREED, "Approved 4 Nov", "Marigold and rose."],
    [DRAFTED, "Only the team sees it", "An ivory canopy on six poles."],
    [NOT_STARTED, "Only the team sees it", "Chitra Rao hasn’t started it yet."],
    [AWAY, "Put away", "Taken back. The family doesn’t see it any more."],
  ])("%#: says where it stands and a line about it", (design, chip, line) => {
    const item = listed(design);
    expect(designChip(item, NOW).label).toBe(chip);
    expect(designLine(item, NOW)).toBe(line);
  });

  it("quotes the family, and names who works on a draft with no words", () => {
    const asked = listed({ ...AGREED, versions: [said("revision_requested", "Less gold?")] });
    expect(designLine(asked, NOW)).toBe("“Less gold?”");
    const quiet = listed({ ...DRAFTED, versions: [versionFixture({ summary: null })] });
    expect(designLine(quiet, NOW)).toBe("Chitra Rao is working on it.");
  });

  it("is read out once, in one go", () => {
    expect(designSpoken(listed(NOT_STARTED), NOW)).toBe(
      "Mehendi entrance, Not started, Only the team sees it, Chitra Rao hasn’t started it yet.",
    );
  });

  it("says how much of what the family wrote waits for an answer (D-337)", () => {
    expect(unansweredWords(WITH_FAMILY)).toBeNull();
    expect(unansweredWords({ unansweredCount: 1 })).toBe("One comment to answer");
    expect(unansweredWords({ unansweredCount: 3 })).toBe("3 comments to answer");
    expect(designSpoken({ ...listed(AGREED), unansweredCount: 1 }, NOW)).toMatch(
      /^Colours, Version 1, Approved 4.Nov, One comment to answer, /,
    );
  });

  it("counts those in use, and the ones that wait for the family", () => {
    expect(designsStanding(EVERY)).toBe("4 designs, 1 with the family");
    expect(designsStanding([DRAFTED])).toBe("1 design");
  });
});

describe("what keeps a draft from the family", () => {
  it("is that there is no picture, or what is wrong with one", () => {
    expect(shareBlocker({ pictures: [] })?.title).toBe("Add a picture first");
    const pending = pictureFixture({ scanStatus: "pending" });
    expect(shareBlocker({ pictures: [pending] })?.title).toBe("Still being checked");
    expect(shareBlocker({ pictures: [pictureFixture()] })).toBeNull();
  });
});
