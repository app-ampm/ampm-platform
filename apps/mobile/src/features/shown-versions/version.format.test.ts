import type { DesignVersion } from "@ampm/core";

import { DESIGN_NOUN } from "../wedding-designs/designs.format";
import {
  AGREED,
  answered,
  DRAFTED,
  NOT_STARTED,
  pictureFixture,
  versionFixture,
  WITH_FAMILY,
} from "../wedding-designs/wedding-designs.test-utils";
import { pictureBlocker } from "./share-blocker";
import { versionMoveWords } from "./version-moves";
import {
  draftOf,
  fixedNote,
  needsAnother,
  nextVersionNumber,
  versionChip,
  versionStanding,
  wasShown,
  whatItReplaces,
} from "./version.format";

/* What the team reads about any version it shows a family (D-336, D-338), by the designs' own. */

const NOW = new Date("2026-11-06T06:30:00.000Z");
const said = (status: DesignVersion["status"]) => versionFixture(answered(status));

describe("where a version stands", () => {
  it.each([
    [versionFixture(), "Only the team sees it", /^Only the team sees this\./],
    [said("revision_requested"), "Changes asked", "Rhea Sharma asked for changes on 4 November."],
    [said("approved"), "Approved 4 Nov", "Rhea Sharma said yes on 4 November."],
    [said("rejected"), "Turned down", "Rhea Sharma said no on 4 November."],
    [
      said("superseded"),
      "Replaced",
      "Rhea Sharma answered on 4 November, and a newer version took its place.",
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
    expect(versionStanding(waiting, NOW)).toBe("Shared 6 November. They have until 13 November.");
    expect(versionStanding({ ...waiting, answerBy: null }, NOW)).toBe("Shared 6 November.");
  });

  it("says why one they have seen takes no change, and nothing of the others", () => {
    expect(fixedNote(said("approved"))).toBe("Version 1 can’t change now that they’ve seen it.");
    expect(fixedNote(versionFixture())).toBeNull();
    expect(fixedNote(versionFixture({ status: "withdrawn" }))).toBeNull();
  });
});

describe("the versions of one thing", () => {
  it("are numbered on after the last", () => {
    expect(nextVersionNumber(NOT_STARTED)).toBe(1);
    expect(nextVersionNumber(WITH_FAMILY)).toBe(3);
  });

  it("say which is in the making, and whether the family was shown any", () => {
    expect([draftOf(DRAFTED)?.versionNumber, draftOf(WITH_FAMILY)]).toEqual([1, undefined]);
    expect([wasShown(DRAFTED), wasShown(WITH_FAMILY)]).toEqual([false, true]);
  });

  it("say when another is asked for", () => {
    expect([null, said("revision_requested"), said("rejected")].map(needsAnother)).toEqual([
      true,
      true,
      true,
    ]);
    expect([versionFixture(), said("approved")].map(needsAnother)).toEqual([false, false]);
  });

  it("say what becomes of the one before, once another is shared", () => {
    expect(whatItReplaces(WITH_FAMILY.versions)).toMatch(/^It takes the place of version 2/);
    expect(whatItReplaces(AGREED.versions)).toMatch(/^Version 1, which they said yes to, stands/);
    expect(whatItReplaces(NOT_STARTED.versions)).toBeNull();
  });
});

describe("what is asked before a move", () => {
  const about = {
    record: WITH_FAMILY,
    noun: DESIGN_NOUN,
    version: WITH_FAMILY.versions[0] ?? null,
  };

  it("names the version it is about", () => {
    expect(versionMoveWords("take-back", about).title).toBe("Take version 2 back?");
    expect(versionMoveWords("delete-version", about)).toMatchObject({
      confirm: "Delete version 2",
      isDestructive: true,
    });
    expect(versionMoveWords("delete", about).title).toBe("Delete Sangeet stage?");
  });

  it.each([
    [WITH_FAMILY, /^The family is deciding on version 2\./],
    [AGREED, /^The family doesn’t see it any more\./],
    [DRAFTED, /^It leaves the list\./],
  ])("%#: says what the family is left with when it is put away", (design, words) => {
    expect(
      versionMoveWords("put-away", { record: design, noun: DESIGN_NOUN, version: null })
        .description,
    ).toMatch(words);
  });
});

describe("what keeps a draft from the family", () => {
  it.each([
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
    expect(pictureBlocker(pictures)).toEqual({ title, text });
  });

  it("is nothing, once every picture is checked and ours to use, or there is none", () => {
    expect(pictureBlocker([pictureFixture()])).toBeNull();
    expect(pictureBlocker([])).toBeNull();
  });
});
