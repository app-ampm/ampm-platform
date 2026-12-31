import {
  CLOCK_TIME,
  formatDayRange,
  isIsoDate,
  timesFault,
  type ErrorDetail,
  type FunctionOptions,
  type WeddingFunction,
  type WeddingFunctionCreateInput,
  type WeddingFunctionUpdateInput,
  type WeddingProjectStaffView,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import {
  changedEntries,
  intOrNull,
  isWholeNumber,
  numberToText,
  textOrNull,
  withoutNul,
} from "@/features/hotels-admin/hotel-form-fields";

import { roomWords } from "./functions.format";

/*
 * What the form for a function holds and sends (TW-34). Its venue is one choice, "hotel:<id>" for one in a
 * hotel of the wedding and "outside:<id>" for one outside them, and is sent as the kind with the place. No
 * fetching, no rendering.
 */

/** No venue settled yet: a choice like the others. */
export const NO_VENUE = "none";
/** The kind that says nothing by itself, so its name is not taken for the function's. */
const ANY_KIND = "other";
const MOST_GUESTS = 100_000;

export interface FunctionDraft {
  readonly typeId: string;
  readonly name: string;
  readonly day: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly venue: string;
  readonly guests: string;
  readonly theme: string;
  readonly dressCode: string;
  readonly logistics: string;
  readonly notes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const FUNCTION_FIELD_LABELS = {
  typeId: "What it is",
  name: "Name",
  day: "Day",
  startTime: "Starts",
  endTime: "Ends",
  venue: "Venue",
  guests: "Guests",
} as const;
export type FunctionField = keyof typeof FUNCTION_FIELD_LABELS;
export const FUNCTION_FIELD_ORDER = Object.keys(FUNCTION_FIELD_LABELS) as readonly FunctionField[];
export type FunctionErrors = Readonly<Record<FunctionField, string | undefined>>;

function venueValue({ venueKind, venue }: WeddingFunction): string {
  if (!venue || venueKind === "tbd") return NO_VENUE;
  return `${venueKind === "hotel_venue" ? "hotel" : "outside"}:${venue.id}`;
}

export function draftFromFunction(fn: WeddingFunction | null): FunctionDraft {
  return {
    typeId: fn?.type.id ?? "",
    name: fn?.name ?? "",
    day: fn?.functionDate ?? "",
    startTime: fn?.startTime ?? "",
    endTime: fn?.endTime ?? "",
    venue: fn ? venueValue(fn) : NO_VENUE,
    guests: numberToText(fn?.guestEstimate ?? null),
    theme: fn?.theme ?? "",
    dressCode: fn?.dressCode ?? "",
    logistics: fn?.logisticsNotes ?? "",
    notes: fn?.internalNotes ?? "",
  };
}

type Kinds = FunctionOptions["types"];

/**
 * The draft once a kind is chosen: the function takes its kind's name until it is given one of its own.
 *
 * @example
 * withKind(draft, sangeet.id, kinds).name; // "Sangeet"
 */
export function withKind(draft: FunctionDraft, typeId: string, kinds: Kinds): FunctionDraft {
  const nameOf = (id: string): string => {
    const kind = kinds.find((each) => each.id === id);
    return kind && kind.key !== ANY_KIND ? kind.name : "";
  };
  const isItsKinds = ["", nameOf(draft.typeId)].includes(draft.name.trim());
  return { ...draft, typeId, name: isItsKinds ? nameOf(typeId) : draft.name };
}

type Days = Pick<WeddingProjectStaffView, "dateFrom" | "dateTo" | "datesTentative">;

function dayError(day: string, wedding: Days): string | undefined {
  if (day.trim() === "") return "Choose its day";
  if (!isIsoDate(day)) return "Enter a whole date, like 12 February 2027";
  const { dateFrom, dateTo, datesTentative } = wedding;
  if (datesTentative || (day >= dateFrom && day <= dateTo)) return undefined;
  return `Choose a day of the wedding: ${formatDayRange(dateFrom, dateTo)}`;
}

const timeError = (time: string): string | undefined =>
  time.trim() === "" || CLOCK_TIME.test(time) ? undefined : "Enter a time, such as 19:30";

/** What is wrong with a start and an end, each on its own field; the two together once both are times. */
export function timeErrors(
  startTime: string,
  endTime: string,
): Record<"startTime" | "endTime", string | undefined> {
  const start = timeError(startTime);
  const end = timeError(endTime);
  if (start ?? end) return { startTime: start, endTime: end };
  const fault = timesFault(textOrNull(startTime), textOrNull(endTime));
  return { startTime: undefined, endTime: fault?.message };
}

export function checkFunction(draft: FunctionDraft, wedding: Days): FunctionErrors {
  const { typeId, name, day, startTime, endTime, guests } = draft;
  const isCount = isWholeNumber(guests) && Number(guests) <= MOST_GUESTS;
  return {
    typeId: typeId === "" ? "Choose what kind of function it is" : undefined,
    name: textOrNull(withoutNul(name)) === null ? "Give it a name" : undefined,
    day: dayError(day, wedding),
    ...timeErrors(startTime, endTime),
    venue: undefined,
    guests: guests.trim() === "" || isCount ? undefined : "Enter a whole number, such as 250",
  };
}

/** The venue as a request names it: its kind, and the one place that kind asks for. */
function venueBody(venue: string) {
  const [kind, id = null] = venue.split(":");
  if (kind === "hotel") {
    return { venueKind: "hotel_venue", hotelVenueId: id, externalVenueId: null } as const;
  }
  if (kind === "outside") {
    return { venueKind: "external_venue", hotelVenueId: null, externalVenueId: id } as const;
  }
  return { venueKind: "tbd", hotelVenueId: null, externalVenueId: null } as const;
}

/** What a new function sends, once the draft has passed its checks: blanks as nothing. */
export function functionBody(draft: FunctionDraft): WeddingFunctionCreateInput {
  const text = (value: string) => textOrNull(withoutNul(value));
  return {
    functionTypeId: draft.typeId,
    name: withoutNul(draft.name).trim(),
    functionDate: draft.day,
    startTime: textOrNull(draft.startTime),
    endTime: textOrNull(draft.endTime),
    ...venueBody(draft.venue),
    guestEstimate: intOrNull(draft.guests),
    theme: text(draft.theme),
    dressCode: text(draft.dressCode),
    logisticsNotes: text(draft.logistics),
    internalNotes: text(draft.notes),
  };
}

/** What an edit sends: only what changed since the sheet opened, with a venue sent whole. */
export function functionChanges(
  draft: FunctionDraft,
  fn: WeddingFunction,
): WeddingFunctionUpdateInput {
  const opened = draftFromFunction(fn);
  const changes = changedEntries(functionBody(draft), functionBody(opened));
  return draft.venue === opened.venue ? changes : { ...changes, ...venueBody(draft.venue) };
}

/** The field each part of a request is shown in. */
const FIELD_OF: ReadonlyMap<string, FunctionField> = new Map([
  ["functionTypeId", "typeId"],
  ["name", "name"],
  ["functionDate", "day"],
  ["startTime", "startTime"],
  ["endTime", "endTime"],
  ["venueKind", "venue"],
  ["hotelVenueId", "venue"],
  ["externalVenueId", "venue"],
  ["guestEstimate", "guests"],
]);

/** The server's refusals under the sheet's fields; none for a refusal about anything else. */
export function functionRefusals(details: readonly ErrorDetail[]): Partial<FunctionErrors> {
  const placed: Partial<Record<FunctionField, string>> = {};
  for (const { path, message } of details) {
    const field = FIELD_OF.get(path ?? "");
    if (field) placed[field] ??= message;
  }
  return placed;
}

interface Place {
  readonly name: string;
  readonly capacity: number | null;
}

/** Under a venue's name: its hotel, and what it holds. */
function placeLine(place: Place, hotelName: string | null): string | undefined {
  const line = [hotelName, roomWords(place, null)].filter(Boolean).join(". ");
  return line === "" ? undefined : line;
}

/** Every venue the wedding could use, the hotels' first; the function's own stays while it is held there. */
export function venueOptions(
  options: FunctionOptions | undefined,
  fn: WeddingFunction | null,
): readonly SelectOption<string>[] {
  const none = { value: NO_VENUE, label: "Not settled yet" };
  const inHotels = (options?.hotels ?? []).flatMap((hotel) =>
    hotel.venues.map((venue) => ({
      value: `hotel:${venue.id}`,
      label: venue.name,
      description: placeLine(venue, hotel.name),
    })),
  );
  const outside = (options?.venues ?? []).map((venue) => ({
    value: `outside:${venue.id}`,
    label: venue.name,
    description: placeLine(venue, null),
  }));
  const known = [none, ...inHotels, ...outside];
  if (!fn?.venue || known.some(({ value }) => value === venueValue(fn))) return known;
  const { venue } = fn;
  const own = { value: venueValue(fn), label: venue.name };
  return [none, { ...own, description: placeLine(venue, venue.hotelName) }, ...known.slice(1)];
}

/** The kinds a function may be; one's own stays though it is no longer offered. */
export function kindsOf(options: FunctionOptions | undefined, fn: WeddingFunction | null): Kinds {
  const kinds = options?.types ?? [];
  return !fn || kinds.some(({ id }) => id === fn.type.id) ? kinds : [fn.type, ...kinds];
}

/** What the chosen venue holds beside the guests expected, said under the guests; undefined with none. */
export function roomFor(
  { venue, guests }: Pick<FunctionDraft, "venue" | "guests">,
  options: FunctionOptions | undefined,
): string | undefined {
  const id = venue.split(":")[1];
  const places = [
    ...(options?.hotels.flatMap(({ venues }) => venues) ?? []),
    ...(options?.venues ?? []),
  ];
  const place = places.find((each) => each.id === id);
  const expected = isWholeNumber(guests) ? Number(guests) : null;
  const room = place && roomWords(place, expected);
  return room && `${place.name}: ${room.charAt(0).toLowerCase()}${room.slice(1)}`;
}
