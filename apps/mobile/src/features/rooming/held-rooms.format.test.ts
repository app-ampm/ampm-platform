import { ASKED, inr, roomsFixture, SIGNED } from "../wedding-rooms/wedding-rooms.test-utils";
import { heldRows } from "./held-rooms.format";

const NOW = new Date("2026-12-20T09:00:00Z");
const said = (...given: Parameters<typeof heldRows>) =>
  heldRows(...given).map(({ label, value, detail }) => [label, value, detail]);

describe("what the hotels hold, in the locked panel", () => {
  it("names the first day by which some go back, and never that a rate is kept from somebody", () => {
    const later = roomsFixture({ id: "b", release: { by: "2027-02-01", standing: "later" } });
    expect(said([later, SIGNED, ASKED], null, NOW)).toEqual([
      ["Held", "70 rooms", "12 more asked for"],
      ["Give back by", "12 January", undefined],
    ]);
  });

  it("says that the day has passed", () => {
    const late = roomsFixture({ release: { by: "2026-12-12", standing: "past" } });
    expect(said([late], null, NOW)[1]).toEqual([
      "Give back by",
      "12 December",
      "That day has passed",
    ]);
  });

  it("has what AMPM pays for each kind, once it is written down", () => {
    const rates = new Map([[SIGNED.id, inr(9_500)]]);
    expect(said([ASKED], rates, NOW)).toEqual([["Held", "None yet", "12 more asked for"]]);
    expect(said([SIGNED], rates, NOW).at(-1)).toEqual([
      "We pay",
      "₹9,500 a night",
      "Heritage room",
    ]);
  });
});
