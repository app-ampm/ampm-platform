import {
  childrenWords,
  foodWords,
  functionSpoken,
  guestsHeadline,
  guestTiles,
  invitedLine,
  noHouseholds,
  replyParts,
} from "./family-guests.format";
import { NUMBERS } from "./family-guests.fixtures";

const people = (invited: number, coming: number, waiting: number) => ({
  invited,
  coming,
  waiting,
  notComing: invited - coming - waiting,
});

describe("what a family reads of its guests (CP-31, D-377)", () => {
  it.each([
    [undefined, "Your guests"],
    [people(0, 0, 0), "Your guests"],
    [people(342, 0, 342), "Nobody has answered yet"],
    [people(342, 0, 330), "Nobody is coming yet"],
    [people(342, 1, 330), "1 is coming"],
    [people(342, 251, 74), "251 are coming"],
  ])("is headed by how many come: %o", (counts, headline) => {
    expect(guestsHeadline(counts)).toBe(headline);
  });

  it("says how many were asked, and whom AMPM still waits for", () => {
    expect(invitedLine(people(342, 251, 74))).toBe(
      "342 people are invited. We’re still waiting to hear from 74.",
    );
    expect(invitedLine(people(1, 1, 0))).toBe("1 person is invited, and everybody has answered.");
  });

  it("shares them out by what they said, each part read out whole", () => {
    expect(replyParts(NUMBERS.people).map(({ label }) => label)).toEqual([
      "251 yes",
      "17 no",
      "74 to reply",
    ]);
    expect(replyParts(NUMBERS.people)[2]?.spoken).toBe("74 people still to reply");
  });

  it("says what they eat and how many are children, and nothing while nobody has said", () => {
    const [mehendi, sangeet] = NUMBERS.functions;
    if (!mehendi || !sangeet) throw new Error("two functions");
    expect(foodWords(mehendi, true)).toBe("102 veg");
    expect(foodWords(mehendi, false)).toBe("102 veg, 66 non-veg");
    expect(foodWords(sangeet, true)).toBeNull();
    expect([childrenWords(0), childrenWords(1), childrenWords(21)]).toEqual([
      null,
      "1 child",
      "21 children",
    ]);
    expect(functionSpoken(mehendi)).toBe(
      "Mehendi: 168 people coming, 102 veg, 66 non-veg, 21 children",
    );
    expect(functionSpoken(sangeet)).toBe("Sangeet: 236 people coming");
  });

  it("counts the children on a phone, where the bars have no room, and the households at a desk", () => {
    const labels = (isWide: boolean) => guestTiles(NUMBERS, isWide).map(({ label }) => label);
    expect(labels(false)).toEqual(["bride’s side", "groom’s side", "children"]);
    expect(labels(true)).toEqual(["from the bride’s side", "from the groom’s side", "households"]);
    const both = { ...NUMBERS, sides: { ...NUMBERS.sides, others: 6 } };
    expect(guestTiles(both, false)[2]).toMatchObject({ count: 6, label: "other guests" });
  });

  it("says why the list is empty", () => {
    expect(noHouseholds("Rao", "waiting")).toBe("Nobody by that name is on the list.");
    expect(noHouseholds("", "waiting")).toBe("Everybody has answered.");
    expect(noHouseholds("", "not_coming")).toBe("No household has said that yet.");
  });
});
