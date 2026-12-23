import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of a family's requests (slices 2d and 2e), by template key. Each opens the request. */
export const REQUEST_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "request.sent": say(
    "A family asked for something",
    "Open it to read what they need.",
    "request",
    "beside",
  ),
  "request.replied": say(
    "A family wrote back about their request",
    "Open it to read what they said.",
    "request",
    "beside",
  ),
  "request.withdrawn": say(
    "A family took back something they asked for",
    "There’s nothing left to do for it.",
    "request",
    "none",
  ),
  "request.given": say(
    "A family’s request is yours to answer",
    "Open it to see what they need.",
    "request",
    "beside",
  ),
  "request.note": say(
    "Someone left a note on a family’s request",
    "Open it to read it. Only the team sees it.",
    "request",
    "none",
  ),
};
