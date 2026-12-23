import type { NoticeEmail } from "./client-notice-email";
import { say, type StaffNotice } from "./staff-notice";

/*
 * What is said of a wedding's designs (slices 5a and 5b, D-336, D-337), by template key. No design is named in any of
 * them: its name is read in the app, after sign-in.
 */

/** To the wedding's family. That a version waits for their answer they hear as they do of every approval. */
export const DESIGN_NOTICE_EMAILS: Readonly<Record<string, NoticeEmail>> = {
  "design.message": {
    subject: "AMPM wrote to you about a design",
    line: "AMPM has written to you about something it is designing for your wedding.",
    action: "Read it and write back",
    path: "/portal/wedding/designs/{id}",
  },
};

/** To whoever works on the design and whoever runs the wedding. */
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
  "design.written": say(
    "A family wrote about a design",
    "Open the wedding’s designs to read it and write back.",
    "designs",
    "beside",
  ),
  "design.answered": say(
    "A family answered about a design",
    "Open the wedding’s designs to see what they said.",
    "designs",
    "beside",
  ),
};
