import type { NoticeTemplate } from "./notices.format";

/**
 * What a family reads of its wedding's files (D-339), by template key. No file is named, as in the email beside it: that
 * is read on the page it opens.
 */
export const FILE_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  "file.shared": (entityId) => ({
    title: "AMPM shared a file with you",
    body: "Open your files to see it.",
    href: entityId ? `/portal/wedding/files?wedding=${entityId}` : "/portal/wedding/files",
  }),
};
