import { DESIGN_STAFF_NOTICES } from "./design-notices";
import { FILE_STAFF_NOTICES } from "./file-notices";
import { say, type StaffNotice } from "./staff-notice";
import { VENDOR_STAFF_NOTICES } from "./vendor-notices";

/** What the team is told of a wedding and of the answers its family is asked for, by template key. */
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
  "wedding.ready.team": say(
    "One of your weddings is ready",
    "Every function of it has what it needs. Open it to see the days ahead.",
    "wedding",
    "beside",
  ),
  "wedding.live.team": say(
    "One of your weddings has begun",
    "It is live now. Open it to see what is going on.",
    "wedding",
    "beside",
  ),
  "wedding.not_ready.team": say(
    "One of your weddings isn’t ready after all",
    "It is getting ready again. Open it to see what is still open.",
    "wedding",
    "beside",
  ),
  "wedding.not_live.team": say(
    "One of your weddings hasn’t begun after all",
    "It is ready, and not live yet. Open it to see where it stands.",
    "wedding",
    "beside",
  ),
  "wedding.closing.team": say(
    "One of your weddings is over",
    "What is left now is to close it. Open it to see what is still to settle.",
    "closing",
    "beside",
  ),
  "wedding.closed.team": say(
    "One of your weddings is closed",
    "Everything of it is settled. Nothing on it changes any more, and its family can still read it.",
    "closing",
    "beside",
  ),
  "wedding.reopened.team": say(
    "A closed wedding is open again",
    "Something of it is still to settle. Open it to see what.",
    "closing",
    "beside",
  ),
  "approval.sent": say(
    "A family was asked for their answer",
    "You’ll hear as soon as they give it.",
    "enquiry",
    "none",
  ),
  "budget.answered": say(
    "A family answered about their budget",
    "Open the budget to see what they said.",
    "budget",
    "beside",
  ),
  ...VENDOR_STAFF_NOTICES,
  ...DESIGN_STAFF_NOTICES,
  ...FILE_STAFF_NOTICES,
};
