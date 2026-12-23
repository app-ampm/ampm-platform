import { say, type StaffNotice } from "./staff-notice";

/*
 * What the team is told of a wedding's designs (slice 5a, D-336), by template key. No design is named in any of them:
 * its name is read in the app, after sign-in.
 */
export const DESIGN_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "design.given": say(
    "A design is yours to work on",
    "Open the wedding’s designs to read the brief.",
    "designs",
    "beside",
  ),
  "design.note": say(
    "A colleague left a note on a design",
    "Open the wedding’s designs to read it.",
    "designs",
    "none",
  ),
  "design.answered": say(
    "A family answered about a design",
    "Open the wedding’s designs to see what they said.",
    "designs",
    "beside",
  ),
};
