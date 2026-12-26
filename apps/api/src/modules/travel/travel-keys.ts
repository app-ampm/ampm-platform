/** Who comes and leaves when, and by what (permission-matrix §5.11). */
export const TRAVEL = "rooms.travel_segments";

/** A journey's name in the audit log. */
export const JOURNEY = "travel_segment";

/** The cars of a wedding and who rides in them (permission-matrix §5.11). */
export const CARS = "rooms.vehicles_transfers_passengers";

/** The report the drivers' sheet is one of: arrival and departure manifests (permission-matrix §5.16). */
export const MANIFEST = "reports.rooming_list_arrival_or";

/** Who has gone home again (permission-matrix §5.11), and how the audit log names it. */
export const DEPARTURES = "rooms.guest_departures";
export const DEPARTURE = "guest_departure";

/** A car's name in the audit log, and a ride's. */
export const CAR = "vehicle";
export const RIDE = "transfer";
