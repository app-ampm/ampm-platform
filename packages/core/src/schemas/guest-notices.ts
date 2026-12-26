import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of a wedding's guests (D-364), of the rooms held for them (D-382), of the cars that meet them (D-388) and of their identity documents (D-392), by template key. No guest is named: the app does that. */
export const GUEST_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "guest.asked": say(
    "A guest needs the RSVP team",
    "Open it to see who it is and what they need.",
    "guest_help",
    "beside",
  ),
  "guest.given": say(
    "A guest is yours to help",
    "Open it to see what they need.",
    "guest_help",
    "beside",
  ),
  "guest.replied_late": say(
    "A guest replied after the last day",
    "Open the wedding’s guests to see whether a number has to change.",
    "guests",
    "beside",
  ),
  "rooms.release_near": say(
    "Rooms go back to a hotel soon",
    "Open the wedding’s rooms to give back those nobody will sleep in.",
    "rooms",
    "beside",
  ),
  "rooms.look_again": say(
    "Rooms need another look",
    "Somebody with a room no longer comes, or a confirmed room was changed. Open the rooms to put it right.",
    "rooming",
    "beside",
  ),
  "travel.look_again": say(
    "A pickup needs another look",
    "Somebody with a seat in a car no longer comes, or travels at another time. Open the travel page to put it right.",
    "travel",
    "beside",
  ),
  // In the app alone: a morning of check-ins would else use up the emails that sign-in codes go by.
  "identity.opened": say(
    "Somebody opened an identity document",
    "Open the history to see who it was and why.",
    "history",
    "none",
  ),
};
