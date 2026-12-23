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
