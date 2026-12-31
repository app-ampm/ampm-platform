import {
  doorSentence,
  holderWords,
  noneIn,
  queueSentence,
  queueViews,
  requestLineFor,
  requestSpoken,
  rowEnd,
  teamRequestChip,
} from "./queue.format";
import { COUNTS, PARKING, PRIYA, SONGS, ZOYA } from "./wedding-requests.test-utils";

const now = new Date("2026-11-06T06:30:00.000Z");

describe("the queue's words (TW-42, D-321)", () => {
  it.each([
    ["submitted", "New"],
    ["under_review", "Being checked"],
    ["clarification_requested", "With the family"],
    ["accepted", "To do"],
    ["implemented", "Done"],
    ["rejected", "Said no"],
    ["withdrawn", "Taken back"],
  ] as const)("says a %s one is “%s”", (status, label) => {
    expect(teamRequestChip(status).label).toBe(label);
  });

  it("says who has it by first name, or that nobody does", () => {
    expect(holderWords(PARKING, PRIYA.id)).toBe("Nobody yet");
    expect(holderWords(SONGS, PRIYA.id)).toBe("You");
    expect(holderWords({ ...SONGS, takenBy: ZOYA }, PRIYA.id)).toBe("Zoya");
    // Taken back before anyone had it.
    expect(holderWords({ takenBy: null, status: "withdrawn" }, PRIYA.id)).toBe("Nobody");
  });

  it("ends a row with who has it, that it is new, or where it stands among mixed ones", () => {
    expect(rowEnd(PARKING, "to_answer", PRIYA.id)).toEqual({ label: "New", tone: "danger" });
    expect(rowEnd(SONGS, "to_answer", PRIYA.id)).toEqual({ label: "You" });
    expect(rowEnd(SONGS, "yours", PRIYA.id).label).toBe("Being checked");
    expect(rowEnd({ ...SONGS, status: "implemented" }, "settled", PRIYA.id).label).toBe("Done");
  });

  it("says who asked, when and about what, and whose wedding only among all of them", () => {
    expect(requestLineFor(SONGS, { now, showsWedding: false })).toBe("Kabir, yesterday, Sangeet");
    expect(requestLineFor(PARKING, { now, showsWedding: true })).toBe(
      "Ananya & Kabir. Ananya, yesterday, The hotel",
    );
  });

  it("reads a row as one", () => {
    const options = { now, showsWedding: false, readerId: PRIYA.id };
    expect(requestSpoken(SONGS, options)).toBe(
      "Two more songs for the cousins. Kabir, yesterday, Sangeet. Being checked. With you",
    );
    expect(requestSpoken(PARKING, options)).toContain("New. Nobody yet has it");
  });

  it.each([
    [{}, "One is new, one is being checked"],
    [{ new: 0, checking: 3 }, "Three are being checked"],
    [{ new: 0, checking: 0, withFamily: 2 }, "Nothing waits on us. Two are with the family"],
    [{ new: 0, checking: 0 }, "Nothing waits on us"],
  ])("says how they stand: %o", (over, sentence) => {
    expect(queueSentence({ ...COUNTS, ...over })).toBe(sentence);
  });

  it("says on the way there how many wait for this reader, or how they stand", () => {
    expect(doorSentence({ ...COUNTS, forYou: 3 })).toBe("Three wait for you");
    expect(doorSentence({ ...COUNTS, forYou: 1 })).toBe("One waits for you");
    expect(doorSentence({ ...COUNTS, forYou: 0 })).toBe("One is new, one is being checked");
  });

  it("keeps a reader's own only for someone who takes them on", () => {
    expect(queueViews(true).map(({ view }) => view)).toContain("yours");
    expect(queueViews(false).map(({ view }) => view)).not.toContain("yours");
    expect(noneIn("to_do")?.title).toBe("Nothing left to do");
  });
});
