/** The rooms hotels hold for a wedding (permission-matrix §5.11). */
export const ROOM_BLOCKS = "rooms.room_blocks_client_fields";

/** What AMPM pays a hotel for them (RESTRICTED-FINANCE, A-4). */
export const ROOM_RATES = "rooms.room_blocks_internal_rate";

/** Who sleeps in which. */
export const ROOMING = "rooms.room_allocations_occupants";

/** Where a room on the board stands: its machine in the policy, and its name in the audit log. */
export const ROOM = "room_allocation";

/** The report the hotel's rooming list is of (§5.16), and the shape a hotel gets of it: names, dates, kind of room. */
export const LIST_REPORT = "rooming_list_arrival_or";
export const HOTEL_LIST = "hotel_rooming_list";
export const ROOMING_LIST = `reports.${LIST_REPORT}` as const;
