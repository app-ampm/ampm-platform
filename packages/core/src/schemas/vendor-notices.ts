import type { NoticeEmail } from "./client-notice-email";
import { say, type StaffNotice } from "./staff-notice";

/*
 * What is said of a wedding's vendors (slices 4c and 4e, D-330, D-333), by template key. No vendor and no price is
 * named in any of them: those are read in the app, after sign-in.
 */

const VENDORS_PAGE = "/portal/wedding/vendors?wedding={id}";

/** To the wedding's family. */
export const VENDOR_NOTICE_EMAILS: Readonly<Record<string, NoticeEmail>> = {
  "vendor.sent": {
    subject: "AMPM has vendors for you to look at",
    line: "AMPM has sent you people who could work on your wedding. You can see their work and what they would do, and choose who you like.",
    action: "See them",
    path: VENDORS_PAGE,
  },
  "vendor.reminder": {
    subject: "AMPM is waiting to hear who you like",
    line: "You have still to choose from the people AMPM sent you for your wedding. If none of them feels right, you can say so there.",
    action: "Choose",
    path: VENDORS_PAGE,
  },
  "vendor.message": {
    subject: "AMPM wrote to you about a vendor",
    line: "AMPM has written to you about somebody who could work on your wedding.",
    action: "Read it and write back",
    path: "/portal/wedding/vendors/{id}",
  },
};

/** To whoever offered the vendor and whoever runs the wedding. */
export const VENDOR_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "vendor.answered": say(
    "A family answered about a vendor",
    "Open the wedding’s vendors to see what they said.",
    "vendors",
    "beside",
  ),
  "vendor.written": say(
    "A family wrote about a vendor",
    "Open the wedding’s vendors to read it and write back.",
    "vendors",
    "beside",
  ),
  "vendor.contract_signed": say(
    "A vendor’s contract is signed",
    "Open the wedding’s vendors to see who it is.",
    "vendors",
    "beside",
  ),
};
