import { costsChecked, hotelCosts, rateLine } from "./hotel-costs.format";
import { ratesOf, ROOM_RATE, TAX, VEG_PLATE } from "./hotel-page.fixtures";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const PACKAGE = { ...ROOM_RATE, itemType: "wedding_package", unit: "per_event" } as const;
const SERVICE = {
  ...TAX,
  itemType: "service_charge",
  amount: { minor: 1000, currency: "INR" },
} as const;

describe("rateLine", () => {
  it("names each with what the amount is for", () => {
    expect(rateLine(ROOM_RATE)).toBe("Room, a night");
    expect(rateLine(VEG_PLATE)).toBe("Veg plate, a guest");
    expect(rateLine({ ...ROOM_RATE, itemType: "venue_rental", unit: "per_event" })).toBe(
      "Venue, an event",
    );
    expect(rateLine(TAX)).toBe("Taxes, on everything");
  });
});

describe("hotelCosts", () => {
  it("leads with a whole wedding where the hotel prices one, else with a room", () => {
    const whole = hotelCosts(ratesOf("verified", [ROOM_RATE, PACKAGE, VEG_PLATE]));
    expect(whole.headline).toEqual({ title: "A wedding here costs about", item: PACKAGE });
    expect(whole.rows.map(({ name }) => name)).toEqual(["Room", "Veg plate"]);
    const room = hotelCosts(ratesOf("verified", [VEG_PLATE, ROOM_RATE]));
    expect(room.headline).toEqual({ title: "A room here costs about", item: ROOM_RATE });
    expect(hotelCosts(ratesOf("verified", [VEG_PLATE])).headline).toBeNull();
  });

  it("says what each amount is for and what it includes", () => {
    const { rows } = hotelCosts(ratesOf("verified", [PACKAGE, ROOM_RATE]));
    expect(rows[0]).toMatchObject({
      name: "Room",
      unit: "a night",
      percent: null,
      inclusions: "Breakfast for two",
    });
  });

  it("puts the taxes and the service charge in one row, unless one of them needs its own words", () => {
    const percents = (...items: Parameters<typeof ratesOf>[1][]) =>
      hotelCosts(ratesOf("verified", items.flat() as never)).rows.map(({ name, percent }) => [
        name,
        percent,
      ]);
    expect(percents([SERVICE, TAX])).toEqual([["Taxes and service", "18% + 10%"]]);
    expect(percents([TAX])).toEqual([["Taxes", "18%"]]);
    expect(percents([{ ...SERVICE, inclusions: "On food only" }, TAX])).toEqual([
      ["Service charge", "10%"],
      ["Taxes", "18%"],
    ]);
  });

  it("gives no amount while the rates are on request (AC-04), even when the answer carries one", () => {
    expect(hotelCosts(ratesOf("on_request", [ROOM_RATE]))).toEqual({ headline: null, rows: [] });
    expect(costsChecked(ratesOf("on_request", [ROOM_RATE]), NOW)).toBeNull();
  });
});

describe("costsChecked", () => {
  it("dates the amounts, and calls old ones old", () => {
    expect(costsChecked(ratesOf("verified"), NOW)).toMatchObject({
      isOld: false,
      when: "Checked by AMPM on 2 November.",
    });
    const june = "2026-06-14T06:30:00.000Z";
    expect(costsChecked(ratesOf("stale", [ROOM_RATE], june), NOW)).toEqual({
      isOld: true,
      when: "Old rates, last checked on 14 June.",
      note: "They may have changed. The hotel confirms prices for your dates.",
    });
  });

  it("does not make up a day it was not given", () => {
    expect(costsChecked(ratesOf("verified", [ROOM_RATE], null), NOW)?.when).toBe(
      "Checked by AMPM.",
    );
    expect(costsChecked(ratesOf("stale", [ROOM_RATE], null), NOW)?.when).toBe("Old rates.");
  });
});
