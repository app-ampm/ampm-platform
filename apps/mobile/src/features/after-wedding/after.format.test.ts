import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { closedLine, untilTitle, whenItWas, whereItWent } from "./after.format";

describe("the words of a wedding that is over (D-428)", () => {
  it("says when and where it was, and that it stays", () => {
    expect(whenItWas(OWN_WEDDING)).toBe(
      "Raj Niwas Palace, 12 to 14 February 2027. Everything from it stays here.",
    );
  });

  it("says when AMPM closed it, and until when it is read", () => {
    const now = new Date("2027-03-02T06:30:00.000Z");
    expect(closedLine("2027-03-01")).toBe("AMPM closed it on 1 March 2027.");
    expect(closedLine(null)).toBe("AMPM has closed it.");
    expect(untilTitle("2027-06-01", now)).toBe("You can read everything until 1 June");
    expect(whereItWent("2027-06-01")).toMatch(
      /^You could open your wedding here until 1 June 2027/,
    );
  });
});
