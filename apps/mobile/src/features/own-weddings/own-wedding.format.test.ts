import type { ClientWeddingView } from "@ampm/core";

import {
  countdown,
  familyRole,
  functionWhen,
  mainWedding,
  teamNames,
  teamWork,
  weddingDates,
  weddingPlace,
  weddingSubtitle,
  weddingTitle,
} from "./own-wedding.format";
import { OWN_WEDDING } from "./own-weddings.fixtures";

const wedding = (over: Partial<ClientWeddingView> = {}): ClientWeddingView => ({
  ...OWN_WEDDING,
  ...over,
});
const at = (moment: string) => new Date(moment);

describe("countdown", () => {
  it("counts the days that are left, by India's calendar", () => {
    expect(countdown(wedding(), at("2026-11-06T09:00:00Z"))).toEqual({
      big: "98",
      isWord: false,
      line: "days to go",
    });
    // Half past midnight in India: one day fewer than in London.
    expect(countdown(wedding(), at("2027-02-10T19:00:00Z"))?.line).toBe("day to go");
  });

  it("says which day it is once it has begun", () => {
    expect(countdown(wedding(), at("2027-02-13T06:00:00Z"))).toMatchObject({
      big: "Today",
      line: "is day 2 of 3",
    });
    const oneDay = wedding({ dateTo: "2027-02-12" });
    expect(countdown(oneDay, at("2027-02-12T06:00:00Z"))?.line).toBe("is the day");
  });

  it("counts nothing after it, nor while the days may move", () => {
    const now = at("2026-11-06T09:00:00Z");
    expect(countdown(wedding(), at("2027-02-15T06:00:00Z"))).toBeNull();
    expect(countdown(wedding({ status: "on_hold" }), now)).toBeNull();
    expect(countdown(wedding({ status: "closed" }), now)).toBeNull();
  });
});

describe("when and where", () => {
  it("says the days, and that they may still move", () => {
    expect(weddingDates(wedding())).toBe("12–14 Feb 2027");
    expect(weddingDates(wedding({ datesTentative: true }))).toBe("12–14 Feb 2027, not fixed yet");
  });

  it("names the hotel and its place, the place once", () => {
    expect(weddingPlace(wedding())).toBe("Raj Niwas Palace, Udaipur");
    expect(weddingPlace(wedding({ primaryHotel: null }))).toBe("Udaipur");
    const hotel = { id: OWN_WEDDING.id, name: "Bagh Mahal Udaipur" };
    expect(weddingPlace(wedding({ primaryHotel: hotel }))).toBe("Bagh Mahal Udaipur");
    expect(weddingPlace(wedding({ primaryHotel: null, destination: null }))).toBeNull();
  });

  it("titles the page by the days and the place, or by the couple", () => {
    expect(weddingTitle(wedding())).toBe("Three days in Udaipur");
    expect(weddingTitle(wedding({ dateTo: "2027-02-12" }))).toBe("One day in Udaipur");
    expect(weddingTitle(wedding({ destination: null }))).toBe("Ananya & Kabir");
    expect(weddingSubtitle(wedding())).toBe("Raj Niwas Palace, 12–14 Feb 2027.");
    expect(weddingSubtitle(wedding({ primaryHotel: null }))).toBe("12–14 Feb 2027.");
  });

  it("says when a function is, as a family does", () => {
    const sangeet = { functionDate: "2027-02-13", startTime: "19:30" };
    expect(functionWhen(sangeet)).toBe("Sat 13 Feb, 7:30 pm");
    expect(functionWhen({ ...sangeet, startTime: null })).toBe("Sat 13 Feb, time to come");
  });
});

describe("the people", () => {
  it("says what each of AMPM's people does", () => {
    expect(teamWork({ isLead: true, works: ["planning"] })).toBe("Runs your wedding");
    expect(teamWork({ isLead: false, works: ["design"] })).toBe("Design");
    expect(teamWork({ isLead: false, works: ["guests", "vendors"] })).toBe("Guests and vendors");
    expect(teamWork({ isLead: false, works: [] })).toBe("On your wedding’s team");
  });

  it("names two of them and counts the rest", () => {
    const team = ["Ritu Kapoor", "Ishaan Sethi", "Dev", "Zoya Khan"].map((name) => ({ name }));
    expect(teamNames(team.slice(0, 1))).toBe("Ritu");
    expect(teamNames(team.slice(0, 2))).toBe("Ritu and Ishaan");
    expect(teamNames(team)).toBe("Ritu, Ishaan and 2 more");
  });

  it("says who one of the family is, and that they decide", () => {
    const father = { relation: "Father of the bride", isDecisionMaker: true };
    const bride = { side: "bride", status: "active" } as const;
    expect(familyRole({ ...father, represents: bride })).toBe(
      "Father of the bride, has the final say",
    );
    const uncle = { relation: "Uncle", isDecisionMaker: false };
    expect(familyRole({ ...uncle, represents: { side: "groom", status: "invited" } })).toBe(
      "Uncle, the groom’s side",
    );
    expect(familyRole({ relation: null, isDecisionMaker: false, represents: null })).toBe("Family");
  });
});

describe("mainWedding", () => {
  it("is the first that is not finished", () => {
    const done = wedding({ id: "018f0000-0000-7000-8000-0000000e0002", status: "closed" });
    expect(mainWedding([done, wedding()])?.id).toBe(OWN_WEDDING.id);
    expect(mainWedding([done])?.id).toBe(done.id);
    expect(mainWedding([])).toBeUndefined();
  });
});
