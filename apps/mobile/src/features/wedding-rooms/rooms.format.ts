import {
  formatAmount,
  formatDayRange,
  formatNearDay,
  clientAmount,
  fullestNight,
  internalAmount,
  nightsOf,
  roomsKept,
  type Money,
  type RoomBlock,
  type RoomBlockStatus,
  type RoomKind,
  type RoomRelease,
  type Stay,
} from "@ampm/core";
import type { SelectOption, StatusTone } from "@ampm/ui";

/* What the page of a wedding's held rooms says (TW-55, D-382). Pure words, no fetching. */

interface Look {
  readonly label: string;
  readonly tone: StatusTone;
}

const STATUS_LOOK: Readonly<Record<RoomBlockStatus, Look>> = {
  requested: { label: "Asked for", tone: "warning" },
  held: { label: "Held", tone: "info" },
  contracted: { label: "Contract signed", tone: "success" },
};

export const STATUS_OPTIONS: readonly SelectOption<RoomBlockStatus>[] = [
  { value: "requested", label: "Asked for, no answer yet" },
  { value: "held", label: "The hotel holds them" },
  { value: "contracted", label: "The contract is signed" },
];

export const roomsWords = (rooms: number): string => (rooms === 1 ? "1 room" : `${rooms} rooms`);
const nightsWords = (nights: number): string => (nights === 1 ? "1 night" : `${nights} nights`);
const peopleWords = (people: number): string => (people === 1 ? "1 person" : `${people} people`);

/** How far the hotel has gone with them; that no longer matters once they are all back. */
export const statusLook = (block: RoomBlock): Look =>
  roomsKept(block) === 0 ? { label: "Given back", tone: "neutral" } : STATUS_LOOK[block.status];

/** Which nights: "11 to 14 Feb 2027, 3 nights", from the day they arrive to the one they leave. */
export const stayLine = (stay: Stay): string =>
  `${formatDayRange(stay.checkIn, stay.checkOut)}, ${nightsWords(nightsOf(stay))}`;

/**
 * How many there still are, and how many went back.
 *
 * @example
 * keptLine({ rooms: 40, roomsGivenBack: 5 }); // "35 rooms, 5 given back"
 */
export function keptLine(block: Pick<RoomBlock, "rooms" | "roomsGivenBack">): string {
  const kept = roomsKept(block);
  if (block.roomsGivenBack === 0) return roomsWords(kept);
  if (kept === 0) return `All ${block.rooms} given back`;
  return `${roomsWords(kept)}, ${block.roomsGivenBack} given back`;
}

/** Whom those hold, where AMPM knows how many sleep in one. */
export function sleepsLine(block: RoomBlock): string | null {
  const { sleeps } = block.category;
  const kept = roomsKept(block);
  if (sleeps === null || kept === 0) return null;
  return `Sleeps ${sleeps} each, ${peopleWords(sleeps * kept)}`;
}

/**
 * The day by which the rest goes back, and what there is to say of it as it nears.
 *
 * @example
 * releaseFact({ by: "2027-01-12", standing: "soon" }, now); // { day: "12 January", look: { label: "Soon", … } }
 */
export function releaseFact(
  { by, standing }: RoomRelease,
  now: Date,
): { readonly day: string; readonly look: Look | null } {
  const day = formatNearDay(by, now, { day: "written" });
  if (standing === "past") return { day, look: { label: "That day has passed", tone: "danger" } };
  return { day, look: standing === "soon" ? { label: "Soon", tone: "warning" } : null };
}

/** What one costs a night: the family, or AMPM itself where the reader may see it. */
export const familyRateWords = (rate: Money): string =>
  `${formatAmount(clientAmount(rate.minor, rate.currency))} a room a night`;
export const ourRateWords = (rate: Money): string =>
  `${formatAmount(internalAmount(rate.minor, rate.currency))} a room a night`;

/**
 * What a wedding has on its fullest night, over the page: rooms on other nights are not more rooms.
 *
 * @example
 * heldStanding(blocks); // "47 rooms on the fullest night, for 118 people. 12 more asked for."
 */
export function heldStanding(blocks: readonly RoomBlock[]): string | undefined {
  const held = fullestNight(blocks.filter(({ status }) => status !== "requested"));
  const asked = fullestNight(blocks.filter(({ status }) => status === "requested")).rooms;
  if (held.rooms === 0)
    return asked > 0 ? `${roomsWords(asked)} asked for, none held yet` : undefined;
  const people = held.people === null ? "" : `, for ${peopleWords(held.people)}`;
  const more = asked > 0 ? `. ${asked} more asked for.` : "";
  return `${roomsWords(held.rooms)} on the fullest night${people}${more}`;
}

/** A kind of room, for whoever chooses one: "24 at the hotel, sleeps 3 each". */
export function kindHint({ rooms, sleeps }: RoomKind): string | undefined {
  const parts = [
    ...(rooms === null ? [] : [`${rooms} at the hotel`]),
    ...(sleeps === null ? [] : [`sleeps ${sleeps} each`]),
  ];
  const [first = "", ...rest] = parts;
  return first === ""
    ? undefined
    : [`${first[0]?.toUpperCase()}${first.slice(1)}`, ...rest].join(", ");
}
