import type {
  ClientFunction,
  FunctionVenue,
  WeddingFunction,
  WeddingFunctionCreateRequest,
  WeddingFunctionUpdateRequest,
} from "@ampm/core";

import type { StoredFields } from "../../common/changes.js";
import { clockTime, isoDay, storedDay, storedTime } from "../../db/stored-times.js";
import { mostGuests } from "../hotels/hotels.view.js";
import type { FunctionData, WeddingFunctionRow } from "./wedding-functions.repository.js";

const timeOf = (time: Date | null): string | null => (time === null ? null : clockTime(time));

function toVenue({ hotelVenue, externalVenue }: WeddingFunctionRow): FunctionVenue | null {
  if (hotelVenue) {
    const { id, name, hotel } = hotelVenue;
    return { id, name, hotelName: hotel.name, capacity: mostGuests(hotelVenue) };
  }
  if (!externalVenue) return null;
  const { id, name, capacity } = externalVenue;
  return { id, name, hotelName: null, capacity };
}

/** Where a function is held, in one name; null while it has no place. */
export function venueNamed(
  row: WeddingFunctionRow,
): { readonly id: string; readonly name: string } | null {
  const venue = toVenue(row);
  if (!venue) return null;
  const { id, name, hotelName } = venue;
  return { id, name: hotelName === null ? name : `${name}, ${hotelName}` };
}

/** What the team and the family both read of a function: CLIENT fields, and none other. */
const shared = (row: WeddingFunctionRow) => ({
  id: row.id,
  name: row.name,
  functionDate: isoDay(row.functionDate),
  startTime: timeOf(row.startTime),
  endTime: timeOf(row.endTime),
  guestEstimate: row.guestEstimate,
  theme: row.theme,
  dressCode: row.dressCode,
  status: row.status,
  cancelledAt: row.cancelledAt?.toISOString() ?? null,
});

/** One function for the wedding's team (TW-34), with the notes and the readiness the family never sees. */
export function toWeddingFunction(row: WeddingFunctionRow): WeddingFunction {
  const { id, typeKey: key, name } = row.functionType;
  return {
    ...shared(row),
    type: { id, key, name },
    venueKind: row.venueKind,
    venue: toVenue(row),
    readinessStatus: row.readinessStatus,
    logisticsNotes: row.logisticsNotes,
    internalNotes: row.internalNotes,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Where a function is held, as a row holds it. */
interface VenueRow {
  readonly hotelVenue: { readonly name: string; readonly hotel: { readonly name: string } } | null;
  readonly externalVenue: { readonly name: string; readonly address: string | null } | null;
}

/** The place as the family and its guests read it: its name, the hotel's or the address, and no more. */
export function toClientVenue({ hotelVenue, externalVenue }: VenueRow): ClientFunction["venue"] {
  if (hotelVenue) {
    return { name: hotelVenue.name, hotelName: hotelVenue.hotel.name, address: null };
  }
  if (!externalVenue) return null;
  return { name: externalVenue.name, hotelName: null, address: externalVenue.address };
}

/** One function for the wedding's own family (CP-22). */
export function toClientFunction(row: WeddingFunctionRow): ClientFunction {
  const { typeKey: key, name } = row.functionType;
  return {
    ...shared(row),
    type: { key, name },
    venue: toClientVenue(row),
    sharedLines: row._count.programme,
  };
}

/** A stored function as an edit would send it, for what the edit changes. */
export function asSent(row: WeddingFunctionRow): StoredFields<WeddingFunctionUpdateRequest> {
  return {
    functionTypeId: row.functionType.id,
    name: row.name,
    functionDate: isoDay(row.functionDate),
    startTime: timeOf(row.startTime),
    endTime: timeOf(row.endTime),
    venueKind: row.venueKind,
    hotelVenueId: row.hotelVenueId,
    externalVenueId: row.externalVenueId,
    guestEstimate: row.guestEstimate,
    theme: row.theme,
    dressCode: row.dressCode,
    logisticsNotes: row.logisticsNotes,
    internalNotes: row.internalNotes,
  };
}

const toStoredTime = (time: string | null): Date | null =>
  time === null ? null : storedTime(time);

/** The fields of an edit as they are stored; one that is not sent stays out. */
export function toPatch(request: WeddingFunctionUpdateRequest): Partial<FunctionData> {
  const { functionDate, startTime, endTime, ...rest } = request;
  return {
    ...rest,
    ...(functionDate === undefined ? {} : { functionDate: storedDay(functionDate) }),
    ...(startTime === undefined ? {} : { startTime: toStoredTime(startTime) }),
    ...(endTime === undefined ? {} : { endTime: toStoredTime(endTime) }),
  };
}

/** A new function as it is stored. */
export function toData(request: WeddingFunctionCreateRequest): FunctionData {
  const { functionDate, startTime, endTime, ...rest } = request;
  return {
    ...rest,
    functionDate: storedDay(functionDate),
    startTime: toStoredTime(startTime),
    endTime: toStoredTime(endTime),
  };
}
