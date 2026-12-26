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
};
