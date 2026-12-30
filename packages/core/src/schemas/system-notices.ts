import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of the hotel form, of AMPM's server and of who runs AMPM and with what, by template key. */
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
  "system.database_backup_late": say(
    "AMPM’s database wasn’t backed up",
    "The last good copy is more than a day old. AMPM keeps working, but ask whoever looks after its server to see to it today. We tell you once a day until there is a new copy.",
    "nothing",
    "beside",
  ),
  "system.files_backup_late": say(
    "AMPM’s photos and documents weren’t backed up",
    "The last good copy is more than a day old. AMPM keeps working, but ask whoever looks after its server to see to it today. We tell you once a day until there is a new copy.",
    "nothing",
    "beside",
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
  "system.super_admin_added": say(
    "AMPM has another Super Admin",
    "Somebody was given the role, or their account was turned back on. Open the history to see who it is and who did it. If it wasn’t one of you, turn that account off at once.",
    "history",
    "beside",
  ),
  "system.super_admin_sign_in": say(
    "A Super Admin’s sign-in was changed",
    "It was reset, or it goes to another email now. Open the history to see whose it is and who did it. If it wasn’t one of you, turn that account off at once.",
    "history",
    "beside",
  ),
  "system.update_started": say(
    "An update of AMPM was started",
    "It is a new version, the one before, or something for the phones. Open the history to see who asked for it.",
    "history",
    "beside",
  ),
};
