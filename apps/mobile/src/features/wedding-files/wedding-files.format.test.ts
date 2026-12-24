import {
  addedLine,
  fileLine,
  filesChips,
  filesIn,
  fileSpoken,
  teamFileIcon,
  whoChip,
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
  it("have a chip for each shelf with something on it, and for what only the team sees", () => {
    expect(filesChips(EVERY).map(({ label, count }) => `${label} ${count}`)).toEqual([
      "Everything 6",
      "Contracts 1",
      "Invoices 1",
      "Plans 3",
      "Other files 1",
      "Only for the team 2",
    ]);
    expect(filesChips([INVOICE]).map(({ view }) => view)).toEqual(["all", "invoices"]);
    expect(filesIn("team", EVERY)).toEqual([TEAM_ONLY_PLAN, HOTEL_CONTRACT]);
  });

  it("say what each is, whom it is about and which version", () => {
    expect(fileLine(HOTEL_CONTRACT)).toBe("Contract, Raj Niwas Palace. PDF, 1.2 MB");
    expect(fileLine(NEWER_SEATING)).toBe("Floor plan, version 2. PDF, 1.2 MB");
    expect(addedLine(TEAM_ONLY_PLAN, NOW)).toBe("2 Nov, Priya Nair");
    expect(addedLine(INVOICE, NOW)).toBe("2 Nov");
  });

  it("say who can open each, and when they have an older one", () => {
    expect(whoChip(TEAM_ONLY_PLAN).label).toBe("Only the team");
    expect(whoChip(SHARED_MENU).label).toBe("The family");
    expect(whoChip(NEWER_SEATING).label).toBe("Family has version 1");
    expect(whoWords(GUEST_LIST)).toMatch(/^The family sent this/);
    expect(whoWords(NEWER_SEATING)).toMatch(/don’t know there is a newer one/);
    expect(whoWords(TEAM_ONLY_PLAN)).toMatch(/^Only the team opens this/);
    expect(whoWords(SHARED_MENU)).toBe("The family and the team open this.");
  });

  it("draw a closed eye on what the family doesn't see, and read a row as one phrase", () => {
    expect(teamFileIcon(TEAM_ONLY_PLAN)).toBe("eye-off");
    expect(teamFileIcon(SHARED_MENU)).toBe("utensils");
    expect(fileSpoken(SHARED_MENU, NOW)).toBe(
      "Tasting menu, Food menu. PDF, 1.2 MB, added 2 Nov, Priya Nair, who can open it: the family",
    );
  });
});
