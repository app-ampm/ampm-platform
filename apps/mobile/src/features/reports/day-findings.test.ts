import { closingFinding, closingNote, functionsFinding, functionsNote } from "./day-findings";
import { CLOSING, FUNCTIONS } from "./reports.test-utils";

describe("what the reports on running and closing weddings say (D-430)", () => {
  it.each([
    [5, 2, "Two of five functions to come are ready"],
    [5, 1, "One of five functions to come is ready"],
    [2, 2, "Both functions to come are ready"],
    [1, 1, "The function to come is ready"],
    [5, 0, "No function to come is ready yet"],
  ])("say of %i functions to come, %i of them ready: %s", (toCome, ready, finding) => {
    expect(functionsFinding({ ...FUNCTIONS, toCome, ready })).toBe(finding);
  });

  it("say how they began once all of them have", () => {
    const over = { ...FUNCTIONS, toCome: 0, ready: 0, stuck: 0, unsent: 0, begun: 3 };
    expect(functionsFinding({ ...over, late: 0 })).toBe("Every function began on time");
    expect(functionsFinding({ ...over, late: 1 })).toBe("One of three functions began late");
    expect(functionsNote({ ...over, late: 1 })).toBeNull();
  });

  it("say in a note what came of those that began before the others", () => {
    expect(functionsNote({ ...FUNCTIONS, begun: 3, late: 1 })).toBe(
      "Three functions began already, one of them late.",
    );
    expect(functionsNote({ ...FUNCTIONS, begun: 1, late: 0 })).toBe(
      "One function began already, on time.",
    );
    expect(functionsNote({ ...FUNCTIONS, begun: 1, late: 1 })).toBe(
      "One function began already, late.",
    );
    expect(functionsNote({ ...FUNCTIONS, begun: 0, late: 0 })).toBeNull();
  });

  it.each([
    [5, 2, "Two of five weddings have something open"],
    [1, 1, "The wedding has something open"],
    [5, 0, "Nothing is open on any wedding"],
  ])("say of %i weddings, %i of them with something open: %s", (weddings, withOpen, finding) => {
    expect(closingFinding({ ...CLOSING, weddings, withOpen })).toBe(finding);
  });

  it("say how many are being closed, and whose account waits", () => {
    expect(closingNote(CLOSING)).toBe(
      "One wedding is being closed. One final account is not approved yet.",
    );
    expect(closingNote({ ...CLOSING, closing: 0, accountsToApprove: 0 })).toBeNull();
  });
});
