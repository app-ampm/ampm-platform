import { say, type StaffNotice } from "./staff-notice";

/** What the RSVP team is told of a wedding's guests (D-364), by template key. No guest is named: the app does that. */
export const GUEST_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "guest.asked": say(
    "A guest needs the RSVP team",
    "Open the wedding’s guests to see who it is.",
    "guests",
    "beside",
  ),
};
