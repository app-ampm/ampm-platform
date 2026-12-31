import {
  figureText,
  formatLongAmount,
  formatShortAmount,
  formatShortDay,
  starsLabel,
  type ClientRateItemView,
  type HotelCompareItem,
  type HotelRateItemType,
  type HotelRatesView,
} from "@ampm/core";
import { formatMoney } from "@ampm/ui";

import { rateLine } from "./hotel-costs.format";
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
  /** With room for all of it, at a desk: "₹18,000–24,000". */
  readonly full: string;
  /** The same in full, for a screen reader. */
  readonly spoken: string;
  /** The best of the hotels on this line; false on every hotel when they are level. */
  readonly isBest: boolean;
  /** An old rate: grey, and never the best on its line. */
  readonly isOld: boolean;
}

export interface CompareLine {
  readonly key: string;
  readonly label: string;
  readonly cells: readonly CompareCell[];
}

/** One part of the side by side: "Will we fit?", "What it costs", "Good to know". */
export interface CompareGroup {
  readonly key: "fit" | "costs" | "know";
  readonly title: string;
  readonly lines: readonly CompareLine[];
}

/** What a line reads from a hotel, with a number to rank it by; null when it cannot be ranked. */
interface Reading {
  readonly text: string;
  readonly full?: string;
  readonly spoken?: string;
  readonly score?: number | null;
  readonly isOld?: boolean;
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
    cells: readings.map(({ hotelId, text, full, spoken, score, isOld }) => ({
      hotelId,
      text,
      full: full ?? text,
      spoken: spoken ?? full ?? text,
      isBest: best !== null && score === best,
      isOld: isOld ?? false,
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

/**
 * A hotel's rate on a line: ranked by the middle of its range, only when quoted in the line's unit, and never once it is
 * old: what a hotel charged in June does not beat what another charges now.
 */
function rateReading(
  rates: HotelRatesView,
  type: HotelRateItemType,
  unit: ClientRateItemView["unit"],
): Reading {
  if (!hasRateAmounts(rates)) return { text: "On request" };
  const rate = rateForType(rates, type);
  if (!rate) return NOT_GIVEN;
  const isOld = rates.status === "stale";
  const middle = (rate.amount.minor + (rate.amountMax ?? rate.amount).minor) / 2;
  const score = rate.unit === unit && !isOld ? middle : null;
  const old = isOld ? ", an old rate" : "";
  if (rate.unit === "percent") {
    const text = percentLabel(rate);
    return { text, spoken: `${text}${old}`, score, isOld };
  }
  const { amount, amountMax } = rateAmounts(rate);
  const short = formatShortAmount(amount, amountMax);
  const money = formatMoney(amount, amountMax);
  // A package runs to lakhs, which nobody reads digit by digit.
  const inFull = type === "wedding_package" ? formatLongAmount(amount, amountMax) : money.text;
  // A hotel that quotes another way says so, since the line's own unit would be wrong for it.
  const per = rate.unit === unit ? "" : ` ${priceRangeUnit(rate.unit)}`;
  return {
    text: `${short}${per}`,
    full: `${inFull}${per}`,
    spoken: `${money.label} ${priceRangeUnit(rate.unit)}${old}`,
    score,
    isOld,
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

/** The day a hotel's rates were last checked, which stands over them. */
export interface RatesDay {
  /** "Checked 2 Dec", "Old rates, 14 Jun", "On request". */
  readonly label: string;
  /** For a third of a phone: "Old, 14 Jun". */
  readonly short: string;
  readonly isOld: boolean;
}

export function ratesDay({ rates }: HotelCompareItem, now: Date): RatesDay {
  if (rates.status === "on_request" || !rates.asOf)
    return { label: "On request", short: "On request", isOld: false };
  const day = formatShortDay(rates.asOf, now);
  if (rates.status === "stale")
    return { label: `Old rates, ${day}`, short: `Old, ${day}`, isOld: true };
  return { label: `Checked ${day}`, short: `Checked ${day}`, isOld: false };
}

const count = (value: number | null): Reading =>
  value === null ? NOT_GIVEN : { text: figureText(value), score: value };

/** Whether the hotels differ on something, so the line is worth reading. */
const differs = (items: readonly HotelCompareItem[], of: (item: HotelCompareItem) => unknown) =>
  new Set(items.map(of)).size > 1;

function fitLines(items: readonly HotelCompareItem[]): CompareLine[] {
  const lines: CompareLine[] = [];
  if (items.some((item) => item.summary.capacity))
    lines.push(
      line(
        "holds",
        "Largest venue holds",
        items,
        (item) => count(item.summary.capacity?.max ?? null),
        "more",
      ),
    );
  if (items.some((item) => item.totalRooms !== null))
    lines.push(line("rooms", "Rooms", items, (item) => count(item.totalRooms), "more"));
  return lines;
}

function knowLines(items: readonly HotelCompareItem[]): CompareLine[] {
  const lines: CompareLine[] = [];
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
  return lines;
}

/**
 * The parts of the side by side (ACompare): whether everyone fits, what each hotel charges, and what else tells them
 * apart. A line no hotel has an answer for is left out, the place and the stars when they are the same everywhere, and a
 * part with no line.
 */
export function compareGroups(items: readonly HotelCompareItem[]): CompareGroup[] {
  const groups: CompareGroup[] = [
    { key: "fit", title: "Will we fit?", lines: fitLines(items) },
    { key: "costs", title: "What it costs", lines: rateLines(items) },
    { key: "know", title: "Good to know", lines: knowLines(items) },
  ];
  return groups.filter(({ lines }) => lines.length > 0);
}

/** The same with only the lines the hotels answer differently. */
export function onlyDifferences(groups: readonly CompareGroup[]): CompareGroup[] {
  return groups
    .map((group) => ({
      ...group,
      lines: group.lines.filter(({ cells }) => new Set(cells.map(({ full }) => full)).size > 1),
    }))
    .filter(({ lines }) => lines.length > 0);
}

/** Whether the largest venue takes everyone, in a sentence; null while either number is missing. */
function fitWords({ summary }: HotelCompareItem, guests: number | null): string | null {
  if (guests === null || !summary.capacity) return null;
  const holds = figureText(summary.capacity.max);
  return summary.capacity.max >= guests
    ? `Its largest venue holds all ${figureText(guests)}.`
    : `Its largest venue holds ${holds}, too few for ${figureText(guests)}.`;
}

/**
 * What tells one hotel apart from the others, in a sentence or two (ACompare, AmCompare's "In short"): whether everyone
 * fits, and how far its rates can be trusted.
 */
export function compareWords(
  item: HotelCompareItem,
  groups: readonly CompareGroup[],
  guests: number | null,
  now: Date,
): string {
  const costs = groups.find(({ key }) => key === "costs")?.lines ?? [];
  const room = costs.find(({ key }) => key === "room_rate")?.cells;
  const hasLowest = room?.find(({ hotelId }) => hotelId === item.id)?.isBest ?? false;
  const { isOld, label } = ratesDay(item, now);
  const rates = isOld
    ? `Its rates are old${item.rates.asOf ? `, from ${formatShortDay(item.rates.asOf, now)}` : ""}.`
    : label === "On request"
      ? "Its rates are on request."
      : null;
  return [fitWords(item, guests), hasLowest ? "The lowest room rate checked lately." : null, rates]
    .filter(Boolean)
    .join(" ");
}

/** A cell as one spoken line: "The Lake Pavilion, Holds: 900, the best of these". */
export function cellSpoken(hotelName: string, label: string, cell: CompareCell): string {
  return `${hotelName}, ${label}: ${cell.spoken}${cell.isBest ? ", the best of these" : ""}`;
}
