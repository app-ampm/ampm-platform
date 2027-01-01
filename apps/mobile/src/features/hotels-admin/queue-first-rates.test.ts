import type { RateCardView, RateItemView } from "@ampm/core";

import { askedRates } from "./queue-first-rates";

const item = (over: Partial<RateItemView>): RateItemView => ({
  id: "018f0000-0000-7000-8000-0000000c9001",
  rateCardId: "018f0000-0000-7000-8000-0000000c9000",
  itemType: "room_rate",
  roomCategoryId: null,
  venueId: null,
  amount: { minor: 12_500_00, currency: "INR" },
  amountMax: null,
  isIndicative: true,
  unit: "per_night",
  minQuantity: null,
  inclusionsText: null,
  clientVisible: true,
  ...over,
});

const card = (items: RateItemView[], status: RateCardView["status"] = "stale"): RateCardView => ({
  id: "018f0000-0000-7000-8000-0000000c9000",
  hotelId: "018f0000-0000-7000-8000-0000000c0001",
  name: "Season",
  validFrom: null,
  validTo: null,
  currency: "INR",
  status,
  verificationId: null,
  source: null,
  internalNotes: null,
  items,
});

describe("askedRates", () => {
  it("runs from the lowest to the highest of a kind, in the order they are asked", () => {
    const rates = askedRates([
      card([
        item({
          itemType: "per_plate_veg",
          unit: "per_plate",
          amount: { minor: 2_400_00, currency: "INR" },
        }),
        item({}),
        item({
          amount: { minor: 14_000_00, currency: "INR" },
          amountMax: { minor: 16_000_00, currency: "INR" },
        }),
      ]),
    ]);
    expect(rates).toEqual([
      { key: "room_rate", label: "Room, a night", value: "₹12,500 to ₹16,000" },
      { key: "per_plate_veg", label: "Veg plate", value: "₹2,400" },
    ]);
  });

  it("never tells a line only the team sees, nor a percentage", () => {
    expect(
      askedRates([
        card([item({ clientVisible: false }), item({ itemType: "tax", unit: "percent" })]),
      ]),
    ).toEqual([]);
  });
});
