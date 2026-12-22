import type { ErrorDetail } from "@ampm/core";
import type { ToastOptions } from "@ampm/ui";

import { blockedSaveToastFor } from "./hotel-form-fields";
import type { HotelProfileErrors } from "./hotel-profile.form";

/*
 * Where the profile editor's errors sit. The page is long and Save stays at its foot, so an error in a
 * card above is out of sight when Save is pressed: the editor names the first one in a toast, which
 * carries its own live region, and moves focus to it. A save the server refuses is shown the same
 * way, under the fields its errors name, for what the editor cannot check itself: a PIN sent before the
 * destination list loaded, a cuisine dropped from the options since they loaded, text over its length.
 * Pure, so the order and the placing are tested.
 */

/** The fields only the server checks: the editor sends them as typed. */
export const SERVER_CHECKED_FIELDS = [
  "website",
  "descriptionClient",
  "facilities",
  "internalNotes",
] as const;

/** A field that can be wrong: one the editor checks, or one only the server does. */
export type ProfileFieldKey = keyof HotelProfileErrors | (typeof SERVER_CHECKED_FIELDS)[number];

/** The errors on show, by field. */
export type ProfileFieldErrors = Partial<Record<ProfileFieldKey, string>>;

/** Each field's label as the editor shows it; one entry per key, so a new check cannot be missed. */
const FIELD_LABEL: Record<ProfileFieldKey, string> = {
  name: "Hotel name",
  destinationId: "Place",
  nameAliases: "Other names",
  totalRooms: "Total rooms",
  website: "Its own website",
  descriptionClient: "About the hotel",
  facilities: "Facilities",
  postalCode: "PIN code",
  mapsUrl: "Google Maps link",
  streetViewRef: "Street View link",
  latitude: "Latitude",
  longitude: "Longitude",
  airportDistanceKm: "Airport distance (km)",
  airportDriveMinutes: "Airport drive (minutes)",
  railwayDistanceKm: "Railway station distance (km)",
  railwayDriveMinutes: "Railway station drive (minutes)",
  cityCentreDistanceKm: "City centre distance (km)",
  cityCentreDriveMinutes: "City centre drive (minutes)",
  totalEventSpaceSqm: "Total event space (m²)",
  totalEventSpaceSqft: "Total event space (sq ft)",
  cuisines: "Cuisines",
  minRoomsWithoutBuyout: "Fewest rooms without taking it all",
  minNights: "Fewest nights",
  internalRating: "Our rating",
  internalNotes: "Our notes",
};

/** The fields in the order the page shows them: down its left column, then its right (one under the other on a phone). */
export const PROFILE_FIELD_ORDER: readonly ProfileFieldKey[] = [
  "name",
  "destinationId",
  "totalRooms",
  "website",
  "nameAliases",
  "descriptionClient",
  "facilities",
  "postalCode",
  "mapsUrl",
  "streetViewRef",
  "latitude",
  "longitude",
  "airportDistanceKm",
  "airportDriveMinutes",
  "railwayDistanceKm",
  "railwayDriveMinutes",
  "cityCentreDistanceKm",
  "cityCentreDriveMinutes",
  "totalEventSpaceSqm",
  "totalEventSpaceSqft",
  "cuisines",
  "minRoomsWithoutBuyout",
  "minNights",
  "internalRating",
  "internalNotes",
];

/** Whether a name is a field the editor shows an error under. */
function isProfileFieldKey(name: string): name is ProfileFieldKey {
  return PROFILE_FIELD_ORDER.some((key) => key === name);
}

/** A field's label as the editor shows it. */
export function profileFieldLabel(key: ProfileFieldKey): string {
  return FIELD_LABEL[key];
}

/** The first field on the page with an error, or undefined when there is none. */
export function firstInvalidField(errors: ProfileFieldErrors): ProfileFieldKey | undefined {
  return PROFILE_FIELD_ORDER.find((key) => errors[key] !== undefined);
}

/**
 * The toast for a save the checks blocked or the server refused: it names the first field to fix and
 * why, wherever it sits.
 *
 * @example
 * blockedSaveToast("mapsUrl", "Use an https Google Maps link");
 * // { title: "Check the highlighted fields", description: "Google Maps link: Use an https…", tone: "danger" }
 */
export function blockedSaveToast(key: ProfileFieldKey, message: string): ToastOptions {
  return blockedSaveToastFor(profileFieldLabel(key), message);
}

/**
 * The details of a save the server refused, each under the field the first part of its path names
 * ("cuisines.2" is the cuisines), a field keeping its first message. A detail with no path, or one the
 * editor has no field for, is left out: the toast names the first field placed, or, with none, says
 * the save failed.
 *
 * @example
 * placeServerErrors([{ path: "cuisines.2", message: "Choose a cuisine from the list, or Other" }]);
 * // { cuisines: "Choose a cuisine from the list, or Other" }
 */
export function placeServerErrors(details: readonly ErrorDetail[]): ProfileFieldErrors {
  const fields: ProfileFieldErrors = {};
  for (const { path, message } of details) {
    const key = path?.split(".")[0] ?? "";
    if (isProfileFieldKey(key) && fields[key] === undefined) fields[key] = message;
  }
  return fields;
}

/**
 * The errors on show: a field's own check while it fails, else what the server said of it, so a check
 * the editor could not make (the PIN before the destination list loads) leaves the server's word.
 *
 * @example
 * errorsOnShow({}, { postalCode: "A PIN code is 6 digits" }); // { postalCode: "A PIN code is 6 digits" }
 */
export function errorsOnShow(
  checks: ProfileFieldErrors,
  server: ProfileFieldErrors,
): ProfileFieldErrors {
  const shown: ProfileFieldErrors = {};
  for (const key of PROFILE_FIELD_ORDER) {
    const message = checks[key] ?? server[key];
    if (message !== undefined) shown[key] = message;
  }
  return shown;
}

/**
 * The server's errors still standing once these draft fields change: an edited field's refusal is gone
 * until the next save checks it again.
 *
 * @example
 * withoutEdited({ postalCode: "…", cuisines: "…" }, ["postalCode"]); // { cuisines: "…" }
 */
export function withoutEdited(
  errors: ProfileFieldErrors,
  edited: readonly string[],
): ProfileFieldErrors {
  const left: ProfileFieldErrors = {};
  for (const key of PROFILE_FIELD_ORDER) {
    const message = errors[key];
    if (message !== undefined && !edited.includes(key)) left[key] = message;
  }
  return left;
}
