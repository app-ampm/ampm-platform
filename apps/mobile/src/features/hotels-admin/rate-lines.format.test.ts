import {
  rateCardViewFixture,
  rateItemViewFixture,
  ROOM_ID,
  roomCategoryViewFixture,
  verificationViewFixture,
} from "./hotels-admin.test-utils";
import {
  checkText,
  internalRateText,
  openingSeason,
  rateLine,
  ratePer,
  ratesChecks,
  ratesFor,
  seasonAge,
  seasonChip,
  seasonDays,
  seasonNote,
} from "./rate-lines.format";

const NOW = new Date("2026-11-20T09:00:00.000Z");
const idOf = (n: number) => `018f0000-0000-7000-8000-0000000c10${n}0`;

describe("the season on the rates page", () => {
  it("opens the season clients see now, then an old one, then the first", () => {
    const draft = rateCardViewFixture({ id: idOf(1), status: "draft" });
    const old = rateCardViewFixture({ id: idOf(2), status: "stale" });
    const checked = rateCardViewFixture({ id: idOf(3), status: "verified" });
    expect(openingSeason([draft, old, checked])).toBe(checked);
    expect(openingSeason([draft, old])).toBe(old);
    expect(openingSeason([draft])).toBe(draft);
    expect(openingSeason([])).toBeUndefined();
  });

  it("says when it runs, as far as its days are known", () => {
    expect(seasonDays({ validFrom: "2026-10-01", validTo: "2027-03-31" })).toBe(
      "1 October 2026 to 31 March 2027",
    );
    expect(seasonDays({ validFrom: "2026-10-01", validTo: null })).toBe("From 1 October 2026");
    expect(seasonDays({ validFrom: null, validTo: "2027-03-31" })).toBe("Until 31 March 2027");
    expect(seasonDays({ validFrom: null, validTo: null })).toBeNull();
  });

  it("puts those days under the hotel's name", () => {
    expect(ratesFor({ validFrom: "2026-10-01", validTo: "2027-03-31" })).toBe(
      "Rates for 1 October 2026 to 31 March 2027",
    );
    expect(ratesFor({ validFrom: "2026-10-01", validTo: null })).toBe("Rates from 1 October 2026");
    expect(ratesFor({ validFrom: null, validTo: "2027-03-31" })).toBe("Rates until 31 March 2027");
    expect(ratesFor({ validFrom: null, validTo: null })).toBeUndefined();
  });

  it("marks an old season in gold", () => {
    expect(seasonChip({ status: "stale", verificationId: null }, [], NOW).tone).toBe("danger");
  });

  it("says how old a season's rates are, how they were checked and when they go old", () => {
    const check = verificationViewFixture({ nextDueAt: "2027-01-30T09:00:00.000Z" });
    const age = (status: "draft" | "verified" | "stale" | "retired", checks = [check]) =>
      seasonAge({ status, verificationId: check.id }, checks, NOW);
    expect(age("verified").title).toBe("Checked on 1\u00a0November");
    expect(age("verified").facts.map(({ label, value }) => [label, value])).toEqual([
      ["How", "Phone"],
      ["Goes old on", "30 January 2027"],
    ]);
    const old = age("stale", [{ ...check, status: "stale" }]);
    expect(old.title).toBe("These rates are old");
    expect(old.facts.map(({ label }) => label)).toEqual(["Checked on", "How", "Turned old on"]);
    expect(age("draft", [])).toEqual({ title: "Not checked yet", facts: [] });
    expect(age("retired", []).title).toBe("This season is over");
  });

  it("dates a checked season by the check behind it", () => {
    const check = verificationViewFixture({ verifiedAt: "2026-11-01T09:00:00.000Z" });
    const card = rateCardViewFixture({ status: "verified", verificationId: check.id });
    expect(seasonChip(card, [check], NOW).label).toMatch(/1 Nov$/);
    expect(seasonChip(card, [], NOW).label).not.toMatch(/Nov/);
    expect(seasonChip({ status: "draft", verificationId: null }, [check], NOW).label).toBe("Draft");
  });

  it("says who sees a season in each state", () => {
    expect(seasonNote("draft")).toMatch(/Clients see none of this yet/);
    expect(seasonNote("verified")).toMatch(/Clients see these prices/);
    expect(seasonNote("retired")).toMatch(/clients no longer see it/);
  });
});

describe("a line of rates", () => {
  const places = { rooms: [roomCategoryViewFixture({ name: "Lake View Suite" })], venues: [] };

  it("is titled by the room it prices, with what it is and includes under it", () => {
    const item = rateItemViewFixture({ roomCategoryId: ROOM_ID, inclusionsText: "with breakfast" });
    expect(rateLine(item, places)).toEqual({
      title: "Lake View Suite",
      detail: "Room rate, with breakfast",
      spoken: "Room rate for Lake View Suite",
    });
    const plain = rateItemViewFixture({ inclusionsText: null });
    expect(rateLine(plain, places)).toEqual({
      title: "Room rate",
      detail: null,
      spoken: "Room rate",
    });
  });

  it("says what a price is for, and the fewest that may be booked", () => {
    expect(ratePer({ unit: "per_plate", minQuantity: null })).toBe("a plate");
    expect(ratePer({ unit: "per_night", minQuantity: 20 })).toBe("a night, at least 20");
  });

  it("writes a line only the team sees as one amount, a range or a percentage", () => {
    expect(internalRateText(rateItemViewFixture())).toBe("₹16,000 to ₹24,000");
    expect(internalRateText(rateItemViewFixture({ amountMax: null }))).toBe("₹16,000");
    const share = rateItemViewFixture({
      unit: "percent",
      amount: { minor: 1800, currency: "INR" },
      amountMax: null,
    });
    expect(internalRateText(share)).toBe("18%");
  });
});

describe("the checks of the rates", () => {
  it("says how each was made, and that an old one is old", () => {
    expect(checkText({ source: "phone", status: "verified" })).toBe("Checked by phone");
    expect(checkText({ source: "phone", status: "stale" })).toBe("Checked by phone, now old");
    expect(checkText({ source: null, status: "verified" })).toBe("Checked");
    expect(checkText({ source: "hotel_form", status: "verified" })).toBe("From the hotel’s form");
  });

  it("lists only the dated checks of the rates, newest first", () => {
    const at = (n: number, verifiedAt: string | null, fieldGroup: "rates" | "rooms" = "rates") =>
      verificationViewFixture({ id: idOf(n), verifiedAt, fieldGroup });
    const checks = ratesChecks(
      [
        at(1, "2026-10-01T09:00:00Z"),
        at(2, null),
        at(3, "2026-11-10T09:00:00Z", "rooms"),
        at(4, "2026-11-02T09:00:00Z"),
      ],
      NOW,
    );
    expect(checks.map(({ key }) => key)).toEqual([idOf(4), idOf(1)]);
  });
});
