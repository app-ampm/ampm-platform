import {
  figureText,
  formatDay,
  formatShortAmount,
  formatShortDay,
  starsLabel,
  type ClientRateItemView,
  type HotelCompareItem,
  type HotelRateItemType,
  type HotelRatesView,
} from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { rateLine } from "./hotel-page.format";
import {
  destinationLabel,
  hasRateAmounts,
  percentLabel,
  priceRangeUnit,
  rateAmounts,
} from "./hotels.format";

/** One hotel's answer on a line of the side by side. */
export interface CompareCell {
  readonly hotelId: string;
  /** Short enough for a third of a phone: "₹18–24K", "420", "2 Nov". */
  readonly text: string;
  /** The same in full, for a screen reader. */
  readonly spoken: string;
  /** The best of the hotels on this line; false on every hotel when they are level. */
  readonly isBest: boolean;
}

export interface CompareLine {
  readonly key: string;
  readonly label: string;
  readonly cells: readonly CompareCell[];
}

/** What a line reads from a hotel, with a number to rank it by; null when it cannot be ranked. */
interface Reading {
  readonly text: string;
  readonly spoken?: string;
  readonly score?: number | null;
}

type Better = "less" | "more" | "neither";

/** The rates a family weighs, in the order the hotel page lists them. */
const RATE_LINES: readonly HotelRateItemType[] = [
  "room_rate",
  "per_plate_veg",
  "per_plate_non_veg",
  "venue_rental",
  "wedding_package",
  "beverage_package",
  "service_charge",
  "tax",
];

const NOT_GIVEN: Reading = { text: "Not given" };

/** The winning score, when at least two hotels can be ranked and they are not all level. */
function bestScore(scores: readonly (number | null | undefined)[], better: Better): number | null {
  const known = scores.filter((score): score is number => typeof score === "number");
  if (better === "neither" || known.length < 2 || new Set(known).size === 1) return null;
  return better === "less" ? Math.min(...known) : Math.max(...known);
}

function line(
  key: string,
  label: string,
  items: readonly HotelCompareItem[],
  read: (item: HotelCompareItem) => Reading,
  better: Better = "neither",
): CompareLine {
  const readings = items.map((item) => ({ hotelId: item.id, ...read(item) }));
  const best = bestScore(
    readings.map(({ score }) => score),
    better,
  );
  return {
    key,
    label,
    cells: readings.map(({ hotelId, text, spoken, score }) => ({
      hotelId,
      text,
      spoken: spoken ?? text,
      isBest: best !== null && score === best,
    })),
  };
}

/**
 * A rate type's indicative range across the hotel's items of that type (a hotel may price several room
 * categories): the lowest amount to the highest upper bound, among the items quoted in the first one's
 * unit so units never mix. Null when the rates show no amounts (on request, AC-04) or carry no such item.
 */
export function rateForType(
  rates: HotelRatesView,
  type: HotelRateItemType,
): ClientRateItemView | null {
  if (!hasRateAmounts(rates)) return null;
  const first = rates.items.find((item) => item.itemType === type);
  if (!first) return null;
  const same = rates.items.filter((item) => item.itemType === type && item.unit === first.unit);
  const low = Math.min(...same.map((item) => item.amount.minor));
  const high = Math.max(...same.map((item) => (item.amountMax ?? item.amount).minor));
  return {
    ...first,
    amount: { ...first.amount, minor: low },
    amountMax: high > low ? { ...first.amount, minor: high } : null,
  };
}

/** A hotel's rate on a line: ranked by the middle of its range, and only when quoted in the line's unit. */
function rateReading(
  rates: HotelRatesView,
  type: HotelRateItemType,
  unit: ClientRateItemView["unit"],
): Reading {
  if (!hasRateAmounts(rates)) return { text: "On request" };
  const rate = rateForType(rates, type);
  if (!rate) return NOT_GIVEN;
  const middle = (rate.amount.minor + (rate.amountMax ?? rate.amount).minor) / 2;
  const score = rate.unit === unit ? middle : null;
  if (rate.unit === "percent") return { text: percentLabel(rate), score };
  const { amount, amountMax } = rateAmounts(rate);
  const short = formatShortAmount(amount, amountMax);
  return {
    // A hotel that quotes another way says so, since the line's own unit would be wrong for it.
    text: rate.unit === unit ? short : `${short} ${priceRangeUnit(rate.unit)}`,
    spoken: `${formatMoney(amount, amountMax).label} ${priceRangeUnit(rate.unit)}`,
    score,
  };
}

function rateLines(items: readonly HotelCompareItem[]): CompareLine[] {
  return RATE_LINES.flatMap((type) => {
    const priced = items
      .map((item) => rateForType(item.rates, type))
      .find((rate): rate is ClientRateItemView => rate !== null);
    if (!priced) return [];
    const read = (item: HotelCompareItem) => rateReading(item.rates, type, priced.unit);
    return [line(type, rateLine(priced), items, read, "less")];
  });
}

/** When AMPM last checked the rates: the latest is the one to trust; an old one never wins. */
function checkedReading({ rates }: HotelCompareItem, now: Date): Reading {
  if (rates.status === "on_request" || !rates.asOf) return { text: "On request" };
  const day = formatShortDay(rates.asOf, now);
  const full = formatDay(rates.asOf);
  if (rates.status === "stale") return { text: `Old, ${day}`, spoken: `old rate, checked ${full}` };
  // Ranked by the day, not the minute: two rates checked on one day are level.
  return { text: day, spoken: `checked ${full}`, score: Date.parse(rates.asOf.slice(0, 10)) };
}

const count = (value: number | null): Reading =>
  value === null ? NOT_GIVEN : { text: figureText(value), score: value };

/** Whether the hotels differ on something, so the line is worth reading. */
const differs = (items: readonly HotelCompareItem[], of: (item: HotelCompareItem) => unknown) =>
  new Set(items.map(of)).size > 1;

/**
 * The lines of the side by side (App-Compare, Portal-Compare): what each hotel charges, how many it holds
 * and sleeps, and when AMPM last checked. A line no hotel has an answer for is left out, and so are the
 * place and the stars when they are the same everywhere.
 */
export function compareLines(items: readonly HotelCompareItem[], now: Date): CompareLine[] {
  const lines = rateLines(items);
  if (items.some((item) => item.summary.capacity))
    lines.push(
      line("holds", "Holds", items, (item) => count(item.summary.capacity?.max ?? null), "more"),
    );
  if (items.some((item) => item.totalRooms !== null))
    lines.push(line("rooms", "Rooms on site", items, (item) => count(item.totalRooms), "more"));
  if (differs(items, (item) => item.destination.id))
    lines.push(
      line("place", "Place", items, (item) => ({
        text: item.destination.name,
        spoken: destinationLabel(item.destination),
      })),
    );
  if (differs(items, (item) => item.starCategory && starsLabel(item.starCategory)))
    lines.push(
      line("stars", "Stars", items, (item) =>
        item.starCategory ? { text: starsLabel(item.starCategory) } : NOT_GIVEN,
      ),
    );
  lines.push(line("checked", "Rate checked", items, (item) => checkedReading(item, now), "more"));
  return lines;
}

/** A cell as one spoken line: "The Lake Pavilion, Holds: 900, the best of these". */
export function cellSpoken(hotelName: string, label: string, cell: CompareCell): string {
  return `${hotelName}, ${label}: ${cell.spoken}${cell.isBest ? ", the best of these" : ""}`;
}
