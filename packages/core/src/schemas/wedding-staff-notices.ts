import { say, type StaffNotice } from "./staff-notice";

/** What the team is told of a wedding, of the answers its family is asked for and of what they ask for, by template key. */
export const WEDDING_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "wedding.team_joined": say(
    "You’re on a wedding’s team",
    "Open it to see where it stands.",
    "wedding",
    "beside",
  ),
  "wedding.lead_given": say(
    "A wedding is yours to run",
    "Open it to see what is still to settle.",
    "wedding",
    "beside",
  ),
  "wedding.planning_started.team": say(
    "Planning has started on one of your weddings",
    "Open it to see where it stands.",
    "wedding",
    "beside",
  ),
  "wedding.on_hold.team": say(
    "One of your weddings is on hold",
    "Open it to see the reason.",
    "wedding",
    "beside",
  ),
  "wedding.resumed.team": say(
    "One of your weddings is under way again",
    "Open it to pick up where you left it.",
    "wedding",
    "beside",
  ),
  "wedding.approvals_started.team": say(
    "One of your weddings is with the client",
    "What the family says yes to now is what we build. Open it to see what they still have to answer.",
    "wedding",
    "beside",
  ),
  "wedding.getting_ready.team": say(
    "One of your weddings is getting ready",
    "Its key approvals are in. Open it to see what comes next.",
    "wedding",
    "beside",
  ),
  "approval.sent": say(
    "A family was asked for their answer",
    "You’ll hear as soon as they give it.",
    "enquiry",
    "none",
  ),
  "request.sent": say(
    "A family asked for something",
    "Open the wedding to see whose it is.",
    "wedding",
    "beside",
  ),
  "request.replied": say(
    "A family wrote back about their request",
    "Open the wedding to see whose it is.",
    "wedding",
    "beside",
  ),
  "request.withdrawn": say(
    "A family took back something they asked for",
    "Open the wedding to see whose it is. There’s nothing left to do for it.",
    "wedding",
    "none",
  ),
};
