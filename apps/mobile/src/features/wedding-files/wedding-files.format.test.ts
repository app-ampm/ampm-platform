import {
  aboutLine,
  addedLine,
  fileLine,
  filesChips,
  filesIn,
  fileSpoken,
  whoSees,
  whoWords,
} from "./wedding-files.format";
import {
  EVERY,
  GUEST_LIST,
  HOTEL_CONTRACT,
  INVOICE,
  NEWER_SEATING,
  SHARED_MENU,
  TEAM_ONLY_PLAN,
} from "./wedding-files.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

describe("the words of a wedding's files (TW-44, D-339)", () => {
  it("have a chip for who sees them, and for each shelf with something on it", () => {
    expect(filesChips(EVERY).map(({ label, count }) => `${label} ${count}`)).toEqual([
      "All 6",
      "Family sees 4",
      "Team only 2",
      "Contracts 1",
      "Invoices 1",
      "Plans 3",
      "Other files 1",
    ]);
    expect(filesChips([INVOICE]).map(({ view }) => view)).toEqual(["all", "family", "invoices"]);
    expect(filesIn("team", EVERY)).toEqual([TEAM_ONLY_PLAN, HOTEL_CONTRACT]);
  });

  it("say what each is, whom it is about and which version", () => {
    expect(fileLine(HOTEL_CONTRACT)).toBe("Contract, Raj Niwas Palace. PDF, 1.2 MB");
    expect(fileLine(NEWER_SEATING)).toBe("Floor plan, version 2. PDF, 1.2 MB");
    expect(addedLine(TEAM_ONLY_PLAN, NOW)).toBe("2 Nov, Priya Nair");
    expect(addedLine(INVOICE, NOW)).toBe("2 Nov");
    expect(aboutLine(HOTEL_CONTRACT, NOW)).toMatch(/^Raj Niwas Palace\. 2 Nov/);
    expect(aboutLine(NEWER_SEATING, NOW)).toMatch(/^Version 2\. /);
    expect(aboutLine(TEAM_ONLY_PLAN, NOW)).toBe("2 Nov, Priya Nair");
  });

  it("say who sees each, and when the family has an older one", () => {
    expect(whoSees(TEAM_ONLY_PLAN)).toEqual({ label: "Team only", isOurs: true, isOlder: false });
    expect(whoSees(SHARED_MENU)).toEqual({ label: "The family", isOurs: false, isOlder: false });
    expect(whoSees(NEWER_SEATING)).toMatchObject({ label: "Family has version 1", isOlder: true });
    expect(whoWords(GUEST_LIST)).toMatch(/^The family sent this/);
    expect(whoWords(NEWER_SEATING)).toMatch(/don’t know there is a newer one/);
    expect(whoWords(TEAM_ONLY_PLAN)).toMatch(/^Only the team opens this/);
    expect(whoWords(SHARED_MENU)).toBe("The family and the team open this.");
  });

  it("read a row as one phrase", () => {
    expect(fileSpoken(SHARED_MENU, NOW)).toBe(
      "Tasting menu, Food menu. PDF, 1.2 MB, added 2 Nov, Priya Nair, who sees it: the family",
    );
  });
});
