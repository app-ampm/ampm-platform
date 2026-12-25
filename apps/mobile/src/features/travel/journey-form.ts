import {
  addDays,
  CLOCK_TIME,
  hasLeft,
  isIsoDate,
  type HouseholdTravel,
  type Journey,
  type JourneyAddInput,
  type JourneyUpdateInput,
  type TravelDirection,
  type TravelMode,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/* What the form for a household's journey holds and sends (TW-56, D-386). No fetching. */

/** Whose journey it is, which way, and the one to change; null for a new one. */
export interface JourneyTarget {
  readonly household: { readonly id: string; readonly name: string };
  readonly direction: TravelDirection;
  readonly journey: Journey | null;
}

export interface JourneyDraft {
  readonly guestIds: readonly string[];
  readonly mode: TravelMode;
  readonly number: string;
  /** Where they come from, or go to. */
  readonly city: string;
  /** The airport or the station at the wedding's end. */
  readonly station: string;
  readonly date: string;
  readonly time: string;
  readonly needsPickup: boolean;
  readonly notes: string;
}

/** What the sheet opens on, once the household is read. */
export interface JourneySource {
  readonly target: JourneyTarget | null;
  readonly home: HouseholdTravel | undefined;
}

export type JourneyField = "guestIds" | "date" | "time";
export const JOURNEY_FIELD_ORDER = [
  "guestIds",
  "date",
  "time",
] as const satisfies readonly JourneyField[];
export type JourneyErrors = Readonly<Partial<Record<JourneyField, string | undefined>>>;

const BLANK: JourneyDraft = {
  guestIds: [],
  mode: "flight",
  number: "",
  city: "",
  station: "",
  date: "",
  time: "",
  needsPickup: false,
  notes: "",
};

const cityOf = ({ direction, from, to }: Journey): string =>
  (direction === "arrival" ? from : to) ?? "";
const stationOf = ({ direction, from, to }: Journey): string =>
  (direction === "arrival" ? to : from) ?? "";

/** The journeys of a household that go one way. */
export const journeysOneWay = (
  { journeys }: Pick<HouseholdTravel, "journeys">,
  direction: TravelDirection,
): readonly Journey[] => journeys.filter((each) => each.direction === direction);

/** Those of a household who come and have not said how, one way. */
export function withoutJourney(
  home: HouseholdTravel,
  direction: TravelDirection,
): HouseholdTravel["people"] {
  const known = new Set(
    journeysOneWay(home, direction).flatMap(({ people }) => people.map(({ guestId }) => guestId)),
  );
  return home.people.filter((person) => !hasLeft(person) && !known.has(person.guestId));
}

/** A new one is for those who have not said how, on the wedding's first day or the day after its last. */
function draftForNew(home: HouseholdTravel, direction: TravelDirection): JourneyDraft {
  const { dateFrom, dateTo } = home.wedding;
  // Most go home the way they came.
  const other = home.journeys.find((each) => each.direction !== direction);
  return {
    ...BLANK,
    guestIds: withoutJourney(home, direction).map(({ guestId }) => guestId),
    date: direction === "arrival" ? dateFrom : addDays(dateTo, 1),
    ...(other && { mode: other.mode, city: cityOf(other), station: stationOf(other) }),
  };
}

export function draftFromJourney({ target, home }: JourneySource): JourneyDraft {
  if (!target || !home) return BLANK;
  const { journey } = target;
  if (!journey) return draftForNew(home, target.direction);
  const on = new Set(journey.people.map(({ guestId }) => guestId));
  return {
    guestIds: home.people.filter(({ guestId }) => on.has(guestId)).map(({ guestId }) => guestId),
    mode: journey.mode,
    number: journey.number ?? "",
    city: cityOf(journey),
    station: stationOf(journey),
    date: journey.date,
    time: journey.time ?? "",
    needsPickup: journey.needsPickup,
    notes: journey.notes ?? "",
  };
}

export const checkJourney = ({
  guestIds,
  date,
  time,
}: JourneyDraft): Record<JourneyField, string | undefined> => ({
  guestIds: guestIds.length === 0 ? "Tick who travels" : undefined,
  date: isIsoDate(date) ? undefined : "Choose the day",
  time:
    time.trim() === "" || CLOCK_TIME.test(time)
      ? undefined
      : "Enter a time, such as 19:30, or leave it empty",
});

const text = (value: string): string | null => textOrNull(withoutNul(value));

function fieldsOf(draft: JourneyDraft, direction: TravelDirection) {
  const isRoad = draft.mode === "road";
  const city = text(draft.city);
  // A drive has no number, and ends at the hotel.
  const station = isRoad ? null : text(draft.station);
  return {
    mode: draft.mode,
    number: isRoad ? null : text(draft.number),
    from: direction === "arrival" ? city : station,
    to: direction === "arrival" ? station : city,
    date: draft.date,
    time: text(draft.time),
    needsPickup: draft.needsPickup,
    notes: text(draft.notes),
    guestIds: [...draft.guestIds],
  };
}

/** What a new journey sends, once the draft has passed its checks. */
export const journeyBody = (
  draft: JourneyDraft,
  { household, direction }: JourneyTarget,
): JourneyAddInput => ({ ...fieldsOf(draft, direction), householdId: household.id, direction });

/** What an edit sends: only what changed since the sheet opened. */
export function journeyChanges(draft: JourneyDraft, source: JourneySource): JourneyUpdateInput {
  const direction = source.target?.direction ?? "arrival";
  return changedEntries(fieldsOf(draft, direction), fieldsOf(draftFromJourney(source), direction));
}

/** What each field is called, by which way they go and on what. */
export function fieldWords(direction: TravelDirection, mode: TravelMode) {
  const isComing = direction === "arrival";
  const isFlight = mode === "flight";
  return {
    guestIds: "Who travels",
    number: isFlight ? "Flight number" : "Train number",
    city: isComing ? "Coming from" : "Going to",
    station: isFlight
      ? isComing
        ? "Airport they land at"
        : "Airport they fly from"
      : isComing
        ? "Station they arrive at"
        : "Station they leave from",
    date: isComing ? "Arriving on" : "Leaving on",
    time: isFlight
      ? isComing
        ? "Lands at"
        : "Takes off at"
      : isComing
        ? "Arrives at"
        : "Leaves at",
    needsPickup: isComing ? "Meet them with a car" : "Take them with a car",
  } as const;
}
