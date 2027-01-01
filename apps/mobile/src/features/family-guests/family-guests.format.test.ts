import {
  answersLine,
  askedFunctions,
  askedLine,
  childrenWords,
  comingFrom,
  functionLine,
  functionSpoken,
  guestsHeadline,
  invitedLine,
  noHouseholds,
  replyParts,
} from "./family-guests.format";
import { KAPOORS, NUMBERS } from "./family-guests.fixtures";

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
    expect(replyParts(NUMBERS.people).map(({ count, words }) => `${count} ${words}`)).toEqual([
      "251 coming",
      "17 not coming",
      "74 to reply",
    ]);
    expect(replyParts(NUMBERS.people)[2]?.spoken).toBe("74 people still to reply");
    // An answer nobody gave has no part.
    expect(replyParts(people(1, 1, 0)).map(({ key }) => key)).toEqual(["yes"]);
  });

  it("says what they eat and how many are children, and nothing while nobody has said", () => {
    const [mehendi, sangeet] = NUMBERS.functions;
    if (!mehendi || !sangeet) throw new Error("two functions");
    expect(functionLine(mehendi)).toBe("102 veg, 66 non-veg. 21 are children");
    expect(functionLine({ ...mehendi, children: 1 })).toBe("102 veg, 66 non-veg. 1 is a child");
    expect(functionLine(sangeet)).toBeNull();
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

  it("says whose guests they are, how many are children, and how many households were asked", () => {
    expect(comingFrom(NUMBERS)).toBe(
      "142 from the bride’s side, 109 from the groom’s side. 24 of them are children.",
    );
    expect(comingFrom({ sides: { bride: 2, groom: 0, others: 6 }, children: 1 })).toBe(
      "2 from the bride’s side, 6 from both or neither. 1 of them is a child.",
    );
    expect(comingFrom({ sides: { bride: 0, groom: 0, others: 0 }, children: 0 })).toBeNull();
    expect(askedLine(NUMBERS)).toBe("We asked 118 households.");
    expect(askedLine({ households: 1 })).toBe("We asked 1 household.");
  });

  it("says why the list is empty", () => {
    expect(noHouseholds("Rao", "waiting")).toBe("Nobody by that name is on the list.");
    expect(noHouseholds("", "waiting")).toBe("Everybody has answered.");
    expect(noHouseholds("", "not_coming")).toBe("No household has said that yet.");
  });
});

describe("what somebody in a household said (CP-32)", () => {
  const answer = (name: string, reply: "coming" | "not_coming" | "waiting") => ({
    id: `id-${name}`,
    name,
    reply,
  });

  it("is one line, with every function they are asked to", () => {
    const said = [
      answer("Mehendi", "not_coming"),
      answer("Haldi", "coming"),
      answer("Sangeet", "coming"),
      answer("Wedding", "waiting"),
    ];
    expect(answersLine(said)).toBe(
      "Coming to Haldi and Sangeet. Can’t come to Mehendi. Not said yet for Wedding",
    );
    expect(answersLine([])).toBe("Not asked to a function yet");
  });

  it("stands under the functions any of them is asked to, in the wedding's order", () => {
    const people = [
      { id: "one", name: "Rohan", answers: [answer("Wedding", "coming")] },
      { id: "two", name: "Meera", answers: [answer("Haldi", "coming"), answer("Tea", "coming")] },
    ];
    const names = askedFunctions(people, ["id-Haldi", "id-Sangeet", "id-Wedding"]).map(
      ({ name }) => name,
    );
    expect(names).toEqual(["Haldi", "Wedding", "Tea"]);
    expect(askedFunctions(KAPOORS.guests, []).map(({ name }) => name)).toEqual([
      "Mehendi",
      "Sangeet",
    ]);
  });
});
