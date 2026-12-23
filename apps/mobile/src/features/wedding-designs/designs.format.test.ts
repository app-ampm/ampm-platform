import type { DesignVersion } from "@ampm/core";

import { designMoveWords } from "./design-moves";
import {
  designChip,
  designLine,
  designScene,
  designSpoken,
  designsStanding,
  fixedNote,
  nextVersionNumber,
  versionChip,
  versionStanding,
  whatItIs,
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

describe("where a version stands", () => {
  it.each([
    [versionFixture(), "Only the team sees it", /^Only the team sees this\./],
    [said("revision_requested"), "Changes asked", "Rhea Sharma asked for changes on 4 Nov."],
    [said("approved"), "Approved 4 Nov", "Rhea Sharma said yes on 4 Nov."],
    [said("rejected"), "Turned down", "Rhea Sharma said no on 4 Nov."],
    [
      said("superseded"),
      "Replaced",
      "Rhea Sharma answered on 4 Nov, and a newer version took its place.",
    ],
    [
      versionFixture({ status: "superseded" }),
      "Replaced",
      "A newer version took its place before they answered.",
    ],
    [versionFixture({ status: "withdrawn" }), "Taken back", /^Taken back\. The family doesn’t/],
  ])("%#: says so in a chip and in a sentence", (version, chip, sentence) => {
    expect(versionChip(version, NOW).label).toBe(chip);
    expect(versionStanding(version, NOW)).toMatch(sentence);
  });

  it("says since when the family has it, and until when", () => {
    const [waiting] = WITH_FAMILY.versions;
    if (!waiting) throw new Error("no version");
    expect(versionChip(waiting, NOW)).toEqual({ label: "With the family", tone: "warning" });
    expect(versionStanding(waiting, NOW)).toBe("Shared 6 Nov. They have until 13 Nov.");
    expect(versionStanding({ ...waiting, answerBy: null }, NOW)).toBe("Shared 6 Nov.");
  });

  it("says why one they have seen takes no change, and nothing of the others", () => {
    expect(fixedNote(said("approved"))).toBe("Version 1 can’t change now that they’ve seen it.");
    expect(fixedNote(versionFixture())).toBeNull();
    expect(fixedNote(versionFixture({ status: "withdrawn" }))).toBeNull();
  });
});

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

  it("is drawn as what it is for until it has a picture, and as paper when it is printed", () => {
    expect(designScene(WITH_FAMILY)).toBe("sangeet");
    expect(designScene({ category: "invitation", function: WITH_FAMILY.function })).toBe("invite");
    expect(designScene({ category: "render", function: null })).toBe("wedding");
  });

  it("says what it is and for what", () => {
    expect(whatItIs(WITH_FAMILY)).toBe("Décor drawing, for Sangeet");
    expect(whatItIs(AGREED)).toBe("Mood board, for the whole wedding");
  });

  it("counts those in use, and the ones that wait for the family", () => {
    expect(designsStanding(EVERY)).toBe("4 designs, 1 with the family");
    expect(designsStanding([DRAFTED])).toBe("1 design");
  });

  it("numbers the next version after the last", () => {
    expect(nextVersionNumber(NOT_STARTED)).toBe(1);
    expect(nextVersionNumber(WITH_FAMILY)).toBe(3);
  });
});

describe("what is asked before a move", () => {
  const about = { design: WITH_FAMILY, version: WITH_FAMILY.versions[0] ?? null };

  it("names the version it is about", () => {
    expect(designMoveWords("take-back", about).title).toBe("Take version 2 back?");
    expect(designMoveWords("delete-version", about)).toMatchObject({
      confirm: "Delete version 2",
      isDestructive: true,
    });
    expect(designMoveWords("delete", about).title).toBe("Delete Sangeet stage?");
  });

  it.each([
    [WITH_FAMILY, /^The family is deciding on version 2\./],
    [AGREED, /^The family doesn’t see it any more\./],
    [DRAFTED, /^It leaves the list\./],
  ])("%#: says what the family is left with when it is put away", (design, words) => {
    expect(designMoveWords("put-away", { design, version: null }).description).toMatch(words);
  });
});

describe("what keeps a draft from the family", () => {
  it.each([
    [[], "Add a picture first", "The family decides by looking at it."],
    [
      [pictureFixture({ scanStatus: "rejected" })],
      "Take off what didn’t pass our check",
      "“From the lawn”",
    ],
    [
      [pictureFixture({ scanStatus: "pending", caption: null })],
      "Still being checked",
      "One picture. Try again in a moment.",
    ],
    [
      [
        pictureFixture({ rightsStatus: "consent_required" }),
        pictureFixture({ caption: null, rightsStatus: "consent_required" }),
      ],
      "Say that we may use it",
      "2 pictures. Change it there first.",
    ],
  ])("%#: says what to do first", (pictures, title, text) => {
    expect(shareBlocker({ pictures })).toEqual({ title, text });
  });

  it("is nothing, once every picture is checked and ours to use", () => {
    expect(shareBlocker({ pictures: [pictureFixture()] })).toBeNull();
  });
});
