import {
  addDays,
  isIsoDate,
  roomStayFaults,
  ROOMS_ADDED_MOST,
  type RoomOnBoard,
  type RoomsAddInput,
  type RoomUpdateRequest,
  type WeddingRooming,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { wholeNumber } from "@/features/wedding-rooms/room-block-form";

/* What the form for rooms on the rooming board holds and sends (TW-55, D-383). No fetching. */

export interface RoomDraft {
  /** Empty until one is chosen. */
  readonly categoryId: string;
  /** One number, or with new rooms several: "211-214, 216". */
  readonly numbers: string;
  /** How many new rooms there are, for those whose numbers the hotel has not given. */
  readonly count: string;
  readonly wing: string;
  readonly floor: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly extraBeds: string;
  readonly isStepFree: boolean;
  readonly isApart: boolean;
  readonly keptFor: string;
  readonly notes: string;
}

/** What the sheet opens on: a room, or the wedding that needs some. */
export interface RoomSource {
  readonly room: RoomOnBoard | null;
  readonly dateFrom: string;
  readonly dateTo: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const ROOM_LABELS = {
  categoryId: "Kind of room",
  numbers: "Room numbers",
  count: "How many rooms",
  checkIn: "First night",
  checkOut: "Leaving on",
  extraBeds: "Extra beds",
  keptFor: "Kept for",
} as const;
export type RoomField = keyof typeof ROOM_LABELS;
export const ROOM_FIELD_ORDER = Object.keys(ROOM_LABELS) as readonly RoomField[];
export type RoomErrors = Readonly<Partial<Record<RoomField, string | undefined>>>;

export const draftFromRoom = ({ room, dateFrom, dateTo }: RoomSource): RoomDraft => ({
  categoryId: room?.category.id ?? "",
  numbers: room?.number ?? "",
  count: "1",
  wing: room?.wing ?? "",
  floor: room?.floor ?? "",
  checkIn: room?.checkIn ?? dateFrom,
  checkOut: room?.checkOut ?? addDays(dateTo, 1),
  extraBeds: String(room?.extraBeds ?? 0),
  isStepFree: room?.isStepFree ?? false,
  isApart: room?.isApart ?? false,
  keptFor: room?.keptFor ?? "",
  notes: room?.notes ?? "",
});

/** A run of rooms, which may begin with letters: "211-214", "G1 – G4". */
const RUN = /^(\D*?)(\d{1,5})\s*[-–]\s*(\D*?)(\d{1,5})$/;
const NUMBER_MOST = 20;

function runOf(part: string): string[] | null {
  const [, wing = "", from = "", again = "", to = ""] = RUN.exec(part) ?? [];
  if (from === "") return [part];
  const count = Number(to) - Number(from) + 1;
  if ((again !== "" && again !== wing) || count < 1 || count > ROOMS_ADDED_MOST) return null;
  return Array.from(
    { length: count },
    (_unused, at) => `${wing}${String(Number(from) + at).padStart(from.length, "0")}`,
  );
}

/**
 * The room numbers somebody typed, or null when a run of them makes no sense.
 *
 * @example
 * numbersFrom("211-213, G4"); // ["211", "212", "213", "G4"]
 */
export function numbersFrom(text: string): readonly string[] | null {
  const runs = text
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map(runOf);
  return runs.some((run) => run === null) ? null : runs.flatMap((run) => run ?? []);
}

function numbersFault(text: string): string | undefined {
  const numbers = numbersFrom(text);
  if (numbers === null) return "Write a run as 211-214";
  if (numbers.length > ROOMS_ADDED_MOST) return `${ROOMS_ADDED_MOST} rooms at a time`;
  if (numbers.some((number) => number.length > NUMBER_MOST)) return "That number is too long";
  const known = new Set(numbers.map((number) => number.toLowerCase()));
  return known.size < numbers.length ? "The same number is there twice" : undefined;
}

function countFault({ numbers, count }: RoomDraft): string | undefined {
  if (numbers.trim() !== "") return undefined;
  const rooms = wholeNumber(count);
  return rooms !== null && rooms >= 1 && rooms <= ROOMS_ADDED_MOST
    ? undefined
    : `Enter how many, ${ROOMS_ADDED_MOST} at most`;
}

export function checkRoom(
  draft: RoomDraft,
  room: RoomOnBoard | null,
): Record<RoomField, string | undefined> {
  const { checkIn, checkOut } = draft;
  const hasDays = isIsoDate(checkIn) && isIsoDate(checkOut);
  const beds = wholeNumber(draft.extraBeds);
  const isTaken = room !== null && room.people.length > 0;
  return {
    categoryId: draft.categoryId === "" ? "Choose a kind of room" : undefined,
    numbers: room ? undefined : numbersFault(draft.numbers),
    count: room ? undefined : countFault(draft),
    checkIn: isIsoDate(checkIn) ? undefined : "Choose the first night",
    checkOut: hasDays
      ? roomStayFaults({ checkIn, checkOut })[0]?.message
      : isIsoDate(checkOut)
        ? undefined
        : "Choose the day they leave",
    extraBeds: beds !== null && beds <= 4 ? undefined : "0 to 4",
    keptFor:
      isTaken && draft.keptFor.trim() !== ""
        ? "Somebody is in it. Take them out first."
        : undefined,
  };
}

const text = (value: string): string | null => textOrNull(withoutNul(value));

const fieldsOf = (draft: RoomDraft) => ({
  categoryId: draft.categoryId,
  checkIn: draft.checkIn,
  checkOut: draft.checkOut,
  wing: text(draft.wing),
  floor: text(draft.floor),
  extraBeds: wholeNumber(draft.extraBeds) ?? 0,
  isStepFree: draft.isStepFree,
  isApart: draft.isApart,
  keptFor: text(draft.keptFor),
  notes: text(draft.notes),
});

/** What new rooms send, once the draft has passed its checks. */
export function roomsBody(draft: RoomDraft): RoomsAddInput {
  const numbers = numbersFrom(draft.numbers) ?? [];
  const unnumbered = Array.from({ length: wholeNumber(draft.count) ?? 1 }, () => null);
  return { ...fieldsOf(draft), numbers: numbers.length > 0 ? [...numbers] : unnumbered };
}

/** What an edit sends: only what changed since the sheet opened. */
export function roomChanges(draft: RoomDraft, source: RoomSource): RoomUpdateRequest {
  const whole = (each: RoomDraft) => ({ ...fieldsOf(each), number: text(each.numbers) });
  return changedEntries(whole(draft), whole(draftFromRoom(source)));
}

/** The nights the hotel holds a kind of room for, longest stay first; null when it holds none. */
export function nightsHeld(held: WeddingRooming["held"], categoryId: string) {
  const [first] = held
    .filter((each) => each.categoryId === categoryId)
    .sort((one, other) => other.rooms - one.rooms);
  return first ? { checkIn: first.checkIn, checkOut: first.checkOut } : null;
}
