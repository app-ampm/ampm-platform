import { describe, expect, it } from "vitest";

import {
  CLOSING_NAMES,
  CLOSING_TITLES,
  closingOpen,
  endOfReading,
  isClosingSettled,
  lastReadDay,
} from "./closing-list";
import { closingKey } from "./schemas/closing-list";

describe("what is still open of a closing item (AC-15.1 to AC-15.3)", () => {
  it("names what it is, one or several", () => {
    expect(closingOpen("departures", ["Meera Kapoor", "Rohan Kapoor"])).toBe(
      "Meera Kapoor and Rohan Kapoor haven’t left yet",
    );
    expect(closingOpen("lost_and_found", ["A gold earring"])).toBe("A gold earring is still here");
    expect(closingOpen("vendors_finished", ["Shree Caterers"])).toBe(
      "Shree Caterers hasn’t finished yet",
    );
    expect(closingOpen("vendors_paid", ["Shree Caterers’s bill 12"])).toBe(
      "Shree Caterers’s bill 12 isn’t paid in full",
    );
    expect(closingOpen("last_invoice", ["Final balance"])).toBe("Final balance has no invoice yet");
  });

  it("names three and counts the rest, unless that is one more", () => {
    const names = ["Asha", "Bela", "Charu", "Divya", "Esha"];
    expect(closingOpen("departures", names)).toBe(
      "Asha, Bela, Charu and two more haven’t left yet",
    );
    expect(closingOpen("departures", names.slice(0, 4))).toBe(
      "Asha, Bela, Charu and Divya haven’t left yet",
    );
  });

  it("is nothing once nothing is open", () => {
    expect(closingOpen("departures", [])).toBeNull();
  });
});

describe("whether an item holds the closing up (D-427)", () => {
  const item = { isTicked: true, open: null, exception: null };

  it("counts a tick only while the records agree", () => {
    expect(isClosingSettled(item)).toBe(true);
    expect(isClosingSettled({ ...item, open: "Meera hasn’t left yet" })).toBe(false);
    expect(isClosingSettled({ ...item, isTicked: false })).toBe(false);
  });

  it("lets one be left out with leave, and only while that stands", () => {
    const open = { isTicked: false, open: "A gold earring is still here" };
    expect(isClosingSettled({ ...open, exception: { status: "allowed" } })).toBe(true);
    for (const status of ["asked", "refused", "ended"] as const) {
      expect(isClosingSettled({ ...open, exception: { status } })).toBe(false);
    }
  });
});

describe("how long a family reads (Q23)", () => {
  it("is the same day some months later, to the end of it in India", () => {
    expect(lastReadDay("2027-01-10", 3)).toBe("2027-04-10");
    expect(lastReadDay("2027-01-31", 3)).toBe("2027-04-30");
    expect(endOfReading("2027-04-30").toISOString()).toBe("2027-04-30T18:29:59.999Z");
  });
});

describe("the names of the items", () => {
  it("are there for each, and no two the same", () => {
    for (const names of [CLOSING_TITLES, CLOSING_NAMES]) {
      expect(new Set(closingKey.options.map((key) => names[key])).size).toBe(8);
    }
  });
});
