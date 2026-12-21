import { clientPriceFrom, clientRateItems } from "./client-rates";
import {
  rateCardViewFixture,
  rateItemViewFixture,
  ROOM_ID,
  VENUE_ID,
} from "./hotels-admin.test-utils";

const idOf = (n: number) => `018f0000-0000-7000-8000-0000000c11${n}0`;
const sum = (minor: number) => ({ minor, currency: "INR" as const });

const suite = rateItemViewFixture({ id: idOf(1), roomCategoryId: ROOM_ID, amount: sum(3000000) });
const suiteOffSeason = rateItemViewFixture({
  id: idOf(2),
  roomCategoryId: ROOM_ID,
  amount: sum(2200000),
});
const teamOnly = rateItemViewFixture({
  id: idOf(3),
  roomCategoryId: ROOM_ID,
  amount: sum(1000000),
  clientVisible: false,
});

describe("client-rates", () => {
  it("keeps the client's lines of the checked seasons, never a line only the team sees", () => {
    const cards = [
      rateCardViewFixture({ status: "verified", items: [suite, teamOnly] }),
      rateCardViewFixture({ id: idOf(8), status: "draft", items: [suiteOffSeason] }),
    ];
    expect(clientRateItems(cards)).toEqual([suite]);
  });

  it("falls back to old rates when no season is checked, and to none otherwise", () => {
    const old = rateCardViewFixture({ status: "stale", items: [suiteOffSeason] });
    expect(clientRateItems([old])).toEqual([suiteOffSeason]);
    expect(clientRateItems([rateCardViewFixture({ status: "retired", items: [suite] })])).toEqual(
      [],
    );
  });

  it("finds the lowest price of a room or venue, and none for one with no price", () => {
    const share = rateItemViewFixture({
      id: idOf(4),
      roomCategoryId: ROOM_ID,
      unit: "percent",
      amount: sum(1000),
    });
    const items = [suite, suiteOffSeason, share];
    expect(clientPriceFrom(items, { roomCategoryId: ROOM_ID })).toBe(suiteOffSeason);
    expect(clientPriceFrom(items, { venueId: VENUE_ID })).toBeNull();
  });
});
