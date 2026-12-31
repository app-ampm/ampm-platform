import {
  asksFor,
  invitationChip,
  invitationLine,
  invitationSpoken,
  shareBlocker,
  wordsMissing,
} from "./invitations.format";
import {
  AGREED,
  answered,
  AWAY,
  DRAFTED,
  EACH_SIDE,
  FOR_ALL,
  invitationFixture,
  listed,
  NOT_WRITTEN,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-invitations.test-utils";
import { draftFromWords, inMode, picturesFromChoices, wordsBody } from "./words-form";

/* What the team reads about an invitation, and what its words' form sends (TW-41, D-338). */

const NOW = new Date("2026-11-09T06:30:00.000Z");

describe("an invitation's card", () => {
  it.each([
    [WITH_FAMILY, "With the family", "Shared 6 November by Chitra, version 2."],
    [DRAFTED, "Only the team sees it", "Gold foil on ivory."],
    [NOT_WRITTEN, "Only the team sees it", "Nobody has written it yet."],
  ] as const)("says where it stands", (invitation, chip, line) => {
    expect(invitationChip(listed(invitation), NOW).label).toBe(chip);
    expect(invitationLine(listed(invitation), NOW)).toBe(line);
  });

  it("has what the family said, and nothing but that it is put away once it is", () => {
    const changes = invitationFixture({
      versions: [versionFixture(answered("revision_requested", "Lakshmi has a k"))],
    });
    expect(invitationLine(listed(changes), NOW)).toBe("“Lakshmi has a k”");
    expect(invitationChip(listed(AGREED), NOW).label).toBe("Approved 4 Nov");
    expect(invitationChip(listed(AWAY), NOW).label).toBe("Put away");
  });

  it("is said once, whole", () => {
    expect(invitationSpoken(listed(WITH_FAMILY), NOW)).toBe(
      "Invitation suite, Invitation, Version 2, With the family, Shared 6 November by Chitra, version 2.",
    );
  });
});

describe("what keeps a draft from the family", () => {
  const version = versionFixture();
  it("is words that are not whole, and never a missing picture", () => {
    expect(wordsMissing([])).toBe("Write the words first");
    expect(wordsMissing([EACH_SIDE[1]])).toBe("Write the words for the bride’s side too");
    expect(wordsMissing([...EACH_SIDE])).toBeNull();
    expect(shareBlocker({ words: [], pictures: version.pictures })?.title).toBe(
      "Write the words first",
    );
    expect(shareBlocker({ words: [...FOR_ALL], pictures: [] })).toBeNull();
  });

  it("is told with what they see", () => {
    const { pictures } = version;
    expect(asksFor({ words: [...EACH_SIDE], pictures: [...pictures, ...pictures] })).toMatch(
      /^They see the words for both sides and the 2 pictures, and say yes to all of it/,
    );
  });
});

describe("the form for its words", () => {
  it("opens a new version on the words and the pictures of the one before it", () => {
    const draft = draftFromWords({ invitation: WITH_FAMILY, version: null });
    expect(draft).toMatchObject({ mode: "sides", summary: "", picturesFrom: "version_before" });
    expect(wordsBody(draft)).toEqual(EACH_SIDE);
  });

  it("offers the pictures of its design once the family agreed to it", () => {
    const labels = (invitation: Parameters<typeof picturesFromChoices>[0]) =>
      picturesFromChoices(invitation).map(({ label }) => label);
    expect(labels(WITH_FAMILY)).toEqual([
      "Those of version 2",
      "Those they said yes to in Colours",
      "None yet",
    ]);
    expect(labels(NOT_WRITTEN)).toEqual(["None yet"]);
  });

  it("keeps what is written when the way it is written changes", () => {
    const draft = draftFromWords({ invitation: DRAFTED, version: DRAFTED.versions[0] ?? null });
    const sides = { ...draft, ...inMode(draft, "sides") };
    expect(sides).toMatchObject({ bride: FOR_ALL[0].text, groom: FOR_ALL[0].text });
    // Going back takes what was there for everyone, not what one side was changed to.
    expect(inMode({ ...sides, bride: "Changed" }, "both")).toEqual({
      mode: "both",
      both: FOR_ALL[0].text,
    });
  });

  it("sends only the sides that have words", () => {
    const draft = draftFromWords({ invitation: NOT_WRITTEN, version: null });
    expect(wordsBody({ ...draft, mode: "sides", bride: "  ", groom: " Come! " })).toEqual([
      { side: "groom", text: "Come!" },
    ]);
  });
});
