import type { NoticeEmail } from "./client-notice-email";
import { say, type StaffNotice } from "./staff-notice";

/*
 * What is said of a wedding's files (D-339), by template key. No file is named in any of them: its name is read in the
 * app, after sign-in.
 */

/** To the wedding's family. An invoice, a contract or a price that comes has a message of its own. */
export const FILE_NOTICE_EMAILS: Readonly<Record<string, NoticeEmail>> = {
  "file.shared": {
    subject: "AMPM shared a file with you",
    line: "AMPM has shared a file for your wedding. You can open it, or keep a copy of it.",
    action: "See your files",
    path: "/portal/wedding/files?wedding={id}",
  },
};

/** To whoever runs the wedding. */
export const FILE_STAFF_NOTICES: Readonly<Record<string, StaffNotice>> = {
  "file.added": say(
    "A family sent a file",
    "Open the wedding’s files to see it.",
    "files",
    "beside",
  ),
};
