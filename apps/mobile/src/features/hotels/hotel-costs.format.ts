import {
  formatNearDay,
  type ClientRateItemView,
  type HotelRateItemType,
  type HotelRateItemUnit,
  type HotelRatesView,
} from "@ampm/core";

import { hasRateAmounts, percentLabel, priceRangeUnit } from "./hotels.format";

/*
 * What a hotel costs, as its page says it (AHotel's "A wedding here costs about"). No fetching, no rules.
 */

const RATE_NAME: Readonly<Record<HotelRateItemType, string>> = {
  room_rate: "Room",
  venue_rental: "Venue",
  per_plate_veg: "Veg plate",
  per_plate_non_veg: "Non-veg plate",
  wedding_package: "Wedding package",
  beverage_package: "Drinks package",
  service_charge: "Service charge",
  tax: "Taxes",
  other: "Other",
};

/** What an amount is for, after its name: "a night", "a guest", "an event". */
const rateFor = (unit: HotelRateItemUnit): string =>
  unit === "per_plate" ? "a guest" : unit === "percent" ? "on everything" : priceRangeUnit(unit);

/** A rate in a line: "Room, a night", "Veg plate, a guest". */
export const rateLine = (item: ClientRateItemView): string =>
  `${RATE_NAME[item.itemType]}, ${rateFor(item.unit)}`;

export interface CostRow {
  readonly key: string;
  readonly name: string;
  readonly unit: string;
  /** An amount to show as money, or the percentage as it is read ("18% + 10%"). */
  readonly item: ClientRateItemView;
  readonly percent: string | null;
  readonly inclusions: string | null;
}

export interface HotelCostView {
  /** What the page leads with, a whole wedding where the hotel prices one, else a room; null without an amount. */
  readonly headline: { readonly title: string; readonly item: ClientRateItemView } | null;
  readonly rows: readonly CostRow[];
}

const isPercent = ({ unit }: ClientRateItemView) => unit === "percent";

function costRow(item: ClientRateItemView, index: number): CostRow {
  return {
    key: `${item.itemType}-${index}`,
    name: RATE_NAME[item.itemType],
    unit: rateFor(item.unit),
    item,
    percent: isPercent(item) ? percentLabel(item) : null,
    inclusions: item.inclusions,
  };
}

/** "Taxes and service, on everything: 18% + 10%" in one row, where the hotel gave both as a percentage. */
function chargeRows(items: readonly ClientRateItemView[]): CostRow[] {
  const charges = items.filter(isPercent);
  const tax = charges.find(({ itemType }) => itemType === "tax");
  const service = charges.find(({ itemType }) => itemType === "service_charge");
  const isPair = tax && service && charges.length === 2 && !tax.inclusions && !service.inclusions;
  if (!isPair) return charges.map(costRow);
  return [
    {
      ...costRow(tax, 0),
      key: "taxes-and-service",
      name: "Taxes and service",
      percent: `${percentLabel(tax)} + ${percentLabel(service)}`,
    },
  ];
}

/** The headline and a row for each rate; empty where the hotel shares its prices on request. */
export function hotelCosts(rates: HotelRatesView): HotelCostView {
  if (!hasRateAmounts(rates)) return { headline: null, rows: [] };
  const priced = rates.items.filter((item) => !isPercent(item));
  const wedding = priced.find(({ itemType }) => itemType === "wedding_package");
  const room = priced.find(({ itemType }) => itemType === "room_rate");
  const lead = wedding ?? room;
  const listed = priced.filter((item) => item !== lead);
  return {
    headline: lead
      ? {
          title: wedding ? "A wedding here costs about" : "A room here costs about",
          item: lead,
        }
      : null,
    rows: [...listed.map(costRow), ...chargeRows(rates.items)],
  };
}

export interface CostsChecked {
  readonly isOld: boolean;
  /** "Checked by AMPM on 2 December.", "Old rates, last checked on 14 June." */
  readonly when: string;
  readonly note: string;
}

/** When the amounts were last checked and what they are worth, said beside them always; null without any. */
export function costsChecked(rates: HotelRatesView, now: Date): CostsChecked | null {
  if (!hasRateAmounts(rates)) return null;
  const day = rates.asOf ? ` on ${formatNearDay(rates.asOf, now)}` : "";
  if (rates.status === "stale")
    return {
      isOld: true,
      when: day ? `Old rates, last checked${day}.` : "Old rates.",
      note: "They may have changed. The hotel confirms prices for your dates.",
    };
  return {
    isOld: false,
    when: `Checked by AMPM${day}.`,
    note: "These are ranges, not a quote. The hotel confirms prices for your dates.",
  };
}
