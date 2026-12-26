import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of the day of a wedding and what has to be right before it (phase 4, D-402), by template key. */
export const WEDDING_DAY_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "readiness.check_stuck": say(
    "A check is stuck",
    "Something that has to be right before a function can’t go on. Open the checks to see what it needs.",
    "readiness",
    "beside",
  ),
  "readiness.exception_asked": say(
    "Somebody asks for an exception",
    "They want a function to go live with a check still open. Only a Super Admin can allow it.",
    "readiness",
    "beside",
  ),
  "readiness.exception_answered": say(
    "There is an answer about an exception",
    "Open the checks to see whether the function may go live without it.",
    "readiness",
    "beside",
  ),
  "readiness.exception_ended": say(
    "An exception is over",
    "The check is open again, and its function can’t go live until it is done.",
    "readiness",
    "beside",
  ),
  "run_of_show.sent": say(
    "There is a new run of show",
    "Open it to see what happens when, what is new since the last one, and what you call.",
    "runOfShow",
    "beside",
  ),
  "roster.sent": say(
    "Your times at a wedding",
    "Open them to see when you are needed and where. Something is new since you last heard.",
    "roster",
    "beside",
  ),
  "incidents.reported": say(
    "Something needs fixing at a wedding",
    "Open the incident to see what it is, and who has it.",
    "incidents",
    "none",
  ),
  "incidents.serious": say(
    "Something serious at a wedding",
    "Open the incident now. It says what happened, who has it and whom to call.",
    "incidents",
    "beside",
  ),
  "incidents.given": say(
    "An incident is yours to see to",
    "Open it to see what happened, and say when you are on it.",
    "incidents",
    "beside",
  ),
  "incidents.went_up": say(
    "An incident needs you",
    "It went up to the Super Admins. Open it now to give it to somebody, or to call whoever reported it.",
    "incidents",
    "beside",
  ),
  "incidents.said": say(
    "There is news of an incident",
    "Somebody wrote about one you reported, or have.",
    "incidents",
    "none",
  ),
  "incidents.fixed": say(
    "An incident is fixed",
    "Open it to read what fixed it. Whoever runs the wedding can close it.",
    "incidents",
    "none",
  ),
  "incidents.reopened": say(
    "An incident is back",
    "It was fixed and isn’t any more. Open it to see what happened.",
    "incidents",
    "beside",
  ),
  "closing.exception_asked": say(
    "Somebody asks to close a wedding with something still open",
    "Open it to read why, and what happens with it instead. Only a Super Admin can answer.",
    "closing",
    "beside",
  ),
  "closing.exception_answered": say(
    "There is an answer about closing a wedding",
    "Open it to read whether it can be closed with that still open.",
    "closing",
    "beside",
  ),
  "closing.exception_ended": say(
    "Something is to settle again before a wedding is closed",
    "A Super Admin took back that it could stay open.",
    "closing",
    "beside",
  ),
  "wedding.feedback_given": say(
    "A family told you how it was",
    "Open their wedding to read what they said, and what they would keep.",
    "closing",
    "beside",
  ),
  "closing.reading_over": say(
    "A family no longer reads its wedding",
    "Its last day is over. Open the wedding to ask a Super Admin to archive it. Nothing is deleted.",
    "closing",
    "beside",
  ),
  "closing.archive_asked": say(
    "Somebody asks to archive a wedding",
    "Its family no longer reads it. Open it to archive it, or to say not yet and why.",
    "closing",
    "beside",
  ),
  "closing.archive_refused": say(
    "A wedding isn’t archived yet",
    "Open it to read why. You can ask again once that is put right.",
    "closing",
    "beside",
  ),
  "closing.archived": say(
    "A wedding is archived",
    "Its family is off it, and the team can still read all of it.",
    "closing",
    "none",
  ),
  "final_account.prepared": say(
    "A final account waits for a yes",
    "Somebody added up what a wedding came to. Open it to look at the figures and approve it.",
    "closing",
    "beside",
  ),
  "final_account.approved": say(
    "A final account is approved",
    "What the wedding came to is settled, and its family can open their closing statement.",
    "closing",
    "beside",
  ),
  "final_account.returned": say(
    "A final account came back",
    "Open it to read why, and prepare it again once that is put right.",
    "closing",
    "beside",
  ),
};
