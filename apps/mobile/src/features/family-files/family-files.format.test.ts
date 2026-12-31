import { OWN_WEDDING_DETAIL } from "../own-weddings/own-weddings.fixtures";
import {
  familyFileLine,
  familyFilesChips,
  familyFilesIn,
  whoOpens,
  wholeProgramme,
} from "./family-files.format";
import { EVERY_FILE, INVOICE, MENU, OUR_LIST } from "./family-files.fixtures";

const NOW = new Date("2026-12-22T06:30:00.000Z");

describe("the words of a family's files (CP-38, D-339)", () => {
  it("say what an invoice asks for, and once it is paid that it is", () => {
    expect(familyFileLine(INVOICE, NOW)).toBe("₹12,50,000, due 4 January");
    const paid = { ...INVOICE, asks: INVOICE.asks && { ...INVOICE.asks, isPaid: true } };
    expect(familyFileLine(paid, NOW)).toBe("₹12,50,000, paid");
  });

  it("say of any other what it is, who of them sent it, and the file itself", () => {
    expect(familyFileLine(MENU, NOW)).toBe("Food menu. PDF, 1.2 MB");
    expect(familyFileLine(OUR_LIST, NOW)).toMatch(/^Guest list from Ananya\. .*24 KB$/);
    const price = { ...MENU, source: "vendor_proposal", type: "other" } as const;
    expect(familyFileLine(price, NOW)).toBe("Price. PDF, 1.2 MB");
  });

  it("have chips only where there is more than one shelf to choose between", () => {
    expect(familyFilesChips([MENU])).toEqual([]);
    expect(familyFilesChips(EVERY_FILE).map(({ label, count }) => `${label} ${count}`)).toEqual([
      "All 3",
      "Invoices 1",
      "Plans 1",
      "Other files 1",
    ]);
    expect(familyFilesIn("others", EVERY_FILE)).toEqual([OUR_LIST]);
  });

  it("name who can open them: everyone who signs in for the wedding, and AMPM", () => {
    expect(whoOpens(OWN_WEDDING_DETAIL.family)).toBe(
      "Only you, Vikram Malhotra and AMPM can open these.",
    );
    expect(whoOpens([])).toBe("Only you and AMPM can open these.");
  });

  it("call the programme by how many functions there are", () => {
    expect([1, 2, 4].map(wholeProgramme)).toEqual([
      "The whole programme",
      "Both functions",
      "All four functions",
    ]);
  });
});
