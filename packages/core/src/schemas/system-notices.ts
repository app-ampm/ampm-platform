import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of the hotel form, of AMPM's server and of the keys it works with, by template key. */
export const SYSTEM_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "system.hotel_form_submitted": say(
    "A hotel sent its information form",
    "Open the form to review it.",
    "forms",
    "own",
  ),
  "system.hotel_form_correction": say(
    "A hotel asked for a correction",
    "Open the form to see it.",
    "forms",
    "own",
  ),
  "system.hotel_form_withdrawal": say(
    "Someone at a hotel took back their consent",
    "They may also have asked to be removed. Open the form to see which hotel, and who.",
    "forms",
    "none",
  ),
  "system.hotel_form_digest": say(
    "Hotel form summary",
    "Open the form requests to see what is waiting.",
    "forms",
    "own",
  ),
  "system.disk_low": say(
    "AMPM's server is running low on space",
    "Free some disk space soon.",
    "nothing",
    "own",
  ),
  "system.disk_critical": say(
    "AMPM's server is almost out of space",
    "New hotel form uploads are refused until space is freed.",
    "nothing",
    "own",
  ),
  "system.disk_recovered": say(
    "AMPM's server has space again",
    "Nothing more to do.",
    "nothing",
    "none",
  ),
  "system.hotel_form_sms_cap": say(
    "The hotel form's SMS limit was reached",
    "No more form codes go by SMS until the limit resets.",
    "nothing",
    "beside",
  ),
  // By email as well: whoever changed them at somebody else's open session would read it in the app first.
  "system.keys_changed": say(
    "The keys of a provider were changed",
    "Open the history to see who did it. If it wasn’t one of you, paste the right keys again on the Developer page.",
    "history",
    "beside",
  ),
};
