import {
  addDays,
  isIsoDate,
  moneyFromRupees,
  ROOM_RATE_MOST,
  roomBlockFaults,
  ROOMS_MOST,
  rupeesFromMinor,
  type RoomBlock,
  type RoomBlockCreateInput,
  type RoomBlockStatus,
  type RoomBlockUpdateRequest,
  type RoomKind,
  type WeddingRoomBlocks,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { choicesOf, rupeesFault } from "@/features/wedding-budget/budget-line-form";

/* What the form for rooms held at a hotel holds and sends (TW-55, D-382). Rates are typed in rupees. No fetching. */

export interface RoomBlockDraft {
  /** Empty until one is chosen. */
  readonly categoryId: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly rooms: string;
  /** Asked for only once some went back. */
  readonly givenBack: string;
  readonly status: RoomBlockStatus;
  readonly releaseBy: string;
  readonly familyRate: string;
  readonly notes: string;
}

/** What the sheet opens on: rooms that are held, or the days of the wedding that needs some. */
export interface RoomBlockSource {
  readonly block: RoomBlock | null;
  readonly dateFrom: string;
  readonly dateTo: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const ROOM_LABELS = {
  categoryId: "Kind of room",
  rooms: "How many rooms",
  givenBack: "Given back already",
  checkIn: "First night",
  checkOut: "Leaving on",
  releaseBy: "Give back by",
  familyRate: "What the family pays a night",
} as const;
export type RoomField = keyof typeof ROOM_LABELS;
export const ROOM_FIELD_ORDER = Object.keys(ROOM_LABELS) as readonly RoomField[];
export type RoomErrors = Readonly<Partial<Record<RoomField, string | undefined>>>;

/** New ones begin as the wedding's own days, leaving the morning after its last. */
export const draftFromBlock = ({ block, dateFrom, dateTo }: RoomBlockSource): RoomBlockDraft => ({
  categoryId: block?.category.id ?? "",
  checkIn: block?.checkIn ?? dateFrom,
  checkOut: block?.checkOut ?? addDays(dateTo, 1),
  rooms: block ? String(block.rooms) : "",
  givenBack: String(block?.roomsGivenBack ?? 0),
  status: block?.status ?? "requested",
  releaseBy: block?.release?.by ?? "",
  familyRate: block?.familyRate ? rupeesFromMinor(block.familyRate.minor) : "",
  notes: block?.notes ?? "",
});

/** A whole number as it was typed, or null when it is not one. */
export const wholeNumber = (text: string): number | null =>
  /^\d{1,5}$/.test(text.trim()) ? Number(text) : null;

/** What a room costs a night: nothing written is fine, and more than any room costs is a slip. */
export function rateFault(text: string): string | undefined {
  const fault = rupeesFault(text, "rate");
  const rate = moneyFromRupees(text);
  return (
    fault ?? (rate && rate.minor > ROOM_RATE_MOST ? "That is more than a room costs" : undefined)
  );
}

function roomsFault(text: string): string | undefined {
  const rooms = wholeNumber(text);
  if (rooms === null || rooms < 1) return "Enter how many, such as 40";
  return rooms > ROOMS_MOST ? `${ROOMS_MOST} at most` : undefined;
}

export function checkRooms(draft: RoomBlockDraft): Record<RoomField, string | undefined> {
  const { categoryId, checkIn, checkOut, releaseBy } = draft;
  const givenBack = wholeNumber(draft.givenBack);
  const hasDays = isIsoDate(checkIn) && isIsoDate(checkOut);
  const faults = hasDays
    ? roomBlockFaults({
        checkIn,
        checkOut,
        releaseBy: isIsoDate(releaseBy) ? releaseBy : null,
        rooms: wholeNumber(draft.rooms) ?? ROOMS_MOST,
        roomsGivenBack: givenBack ?? 0,
      })
    : [];
  const faultOn = (field: string) => faults.find(({ path }) => path === field)?.message;
  return {
    categoryId: categoryId === "" ? "Choose a kind of room" : undefined,
    rooms: roomsFault(draft.rooms),
    givenBack: givenBack === null ? "Enter how many, 0 if none" : faultOn("roomsGivenBack"),
    checkIn: isIsoDate(checkIn) ? undefined : "Choose the first night",
    checkOut: isIsoDate(checkOut) ? faultOn("checkOut") : "Choose the day they leave",
    releaseBy: faultOn("releaseBy"),
    familyRate: rateFault(draft.familyRate),
  };
}

/** What new rooms send, once the draft has passed its checks. */
export const roomsBody = (draft: RoomBlockDraft): RoomBlockCreateInput => ({
  categoryId: draft.categoryId,
  checkIn: draft.checkIn,
  checkOut: draft.checkOut,
  rooms: wholeNumber(draft.rooms) ?? 0,
  status: draft.status,
  releaseBy: draft.releaseBy || null,
  familyRate: moneyFromRupees(draft.familyRate),
  notes: textOrNull(withoutNul(draft.notes)),
});

/** What an edit sends: only what changed since the sheet opened. */
export function roomsChanges(
  draft: RoomBlockDraft,
  source: RoomBlockSource,
): RoomBlockUpdateRequest {
  const whole = (each: RoomBlockDraft) => ({
    ...roomsBody(each),
    roomsGivenBack: wholeNumber(each.givenBack) ?? 0,
  });
  return changedEntries(whole(draft), whole(draftFromBlock(source)));
}

/** A kind of room at one of the wedding's hotels. */
export interface KindAt extends RoomKind {
  readonly hotelName: string;
}

export const kindsOf = ({ hotels }: Pick<WeddingRoomBlocks, "hotels">): readonly KindAt[] =>
  hotels.flatMap(({ name, kinds }) => kinds.map((kind) => ({ ...kind, hotelName: name })));

/**
 * The kinds to choose from, with their hotel's name when the wedding has more than one, and the rooms' own even when the
 * hotel has it no longer.
 */
export function kindChoices(
  { hotels }: Pick<WeddingRoomBlocks, "hotels">,
  own: RoomBlock["category"] | null | undefined,
): readonly SelectOption<string>[] {
  const isOne = hotels.length === 1;
  return choicesOf(
    kindsOf({ hotels }).map(({ id, name, hotelName }) => ({
      id,
      name: isOne ? name : `${name}, ${hotelName}`,
    })),
    own,
  );
}

/** What giving some back sends: how many went back in all; null while what was typed is no such number. */
export function givenBackAfter(block: RoomBlock, text: string): number | null {
  const more = wholeNumber(text);
  if (more === null || more < 1 || more > block.rooms - block.roomsGivenBack) return null;
  return block.roomsGivenBack + more;
}
