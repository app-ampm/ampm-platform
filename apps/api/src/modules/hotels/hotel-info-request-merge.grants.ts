import type { HotelMergeItem } from "@ampm/core";

/*
 * The catalogue keys a merge needs (D-198; plan §4.6 "The service checks every catalogue permission key
 * it writes, because custom roles are live"), besides `hotels.info_requests.approve` on the route. Pure.
 */

const writes = (item: HotelMergeItem): boolean =>
  item.resolved === "take" || item.resolved === "edit" || item.resolved === "create";

/**
 * The keys a planned merge's writes need, in a fixed order.
 *
 * @example
 * requiredMergeKeys({ items, isNewHotel: false, verifies: true });
 * // ["hotels.hotel_profiles_client_fields.update", "hotels.verifications.create"]
 */
export function requiredMergeKeys(merge: {
  readonly items: readonly HotelMergeItem[];
  readonly isNewHotel: boolean;
  readonly verifies: boolean;
}): string[] {
  const { items, isNewHotel } = merge;
  const contacts = items.filter((item) => item.kind === "contact" && writes(item));
  const rows = items.filter(
    (item) => (item.kind === "room" || item.kind === "venue") && writes(item),
  );
  const keys = [
    isNewHotel ? "hotels.hotel_profiles_client_fields.create" : null,
    !isNewHotel && items.some((item) => item.kind === "field" && writes(item))
      ? "hotels.hotel_profiles_client_fields.update"
      : null,
    contacts.some((item) => item.resolved === "create") ? "hotels.hotel_contacts.create" : null,
    contacts.some((item) => item.resolved === "take" || item.decision?.makePrimary === true)
      ? "hotels.hotel_contacts.update"
      : null,
    rows.some((item) => item.resolved === "create") ? "hotels.room_categories_venues.create" : null,
    rows.some((item) => item.resolved === "take") ? "hotels.room_categories_venues.update" : null,
    items.some((item) => item.kind === "file" && item.resolved === "adopt")
      ? "hotels.hotel_documents.create"
      : null,
    items.some((item) => item.kind === "photo" && item.resolved === "adopt")
      ? "hotels.hotel_media_rights_status.update"
      : null,
    merge.verifies ? "hotels.verifications.create" : null,
  ];
  return keys.filter((key): key is string => key !== null);
}
