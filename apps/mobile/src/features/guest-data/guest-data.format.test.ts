import type { FoundGuest } from "@ampm/core";

import { checkWords, erasedWords, erasingPoints, foundSummary } from "./guest-data.format";

const GUEST: FoundGuest = {
  ...{ id: "g1", name: "Rohan Verma", reach: null, isOnList: true, nextContact: null },
  wedding: { id: "w1", name: "Kapoor & Shah" },
  household: { id: "h1", name: "Vermas" },
  householdAfter: "stays",
};

describe("what is said before a guest is erased", () => {
  it("names who it is, and whether they are on the list", () => {
    expect(foundSummary(GUEST)).toBe("Rohan Verma, Vermas, Kapoor & Shah, on the list");
    expect(foundSummary({ ...GUEST, isOnList: false })).toMatch(/, taken off the list$/);
  });

  it("says how to know that it is them, with or without a number", () => {
    expect(checkWords({ reach: "+919820055501" })).toMatch(/number or address we have/);
    expect(checkWords(GUEST)).toMatch(/Ask their family/);
  });

  it("speaks of the headcount only for somebody who is counted", () => {
    expect(erasingPoints(GUEST)[0]).toMatch(/^No headcount changes/);
    expect(erasingPoints({ ...GUEST, isOnList: false }).join(" ")).not.toMatch(/headcount/);
  });

  it("says how long the backups still hold them", () => {
    expect(erasingPoints(GUEST).at(-1)).toMatch(/backups still hold them for up to 21 days/);
  });

  it("tells what becomes of the household", () => {
    const after = (householdAfter: FoundGuest["householdAfter"]) =>
      erasingPoints({ ...GUEST, householdAfter }).join(" ");
    expect(after("stays")).toMatch(/Vermas stays with the others/);
    expect(after("taken_off")).toMatch(/Nobody else of Vermas is on the list/);
    expect(after("erased")).toMatch(/Nobody else of Vermas is held/);
    expect(erasedWords({ guestId: "g1", household: "erased" }, "Vermas")).toBe(
      "Vermas went with them.",
    );
  });
});
