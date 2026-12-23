import type { Href } from "expo-router";

import type { NoticeTemplate } from "./notices.format";

const VENDORS: Href = "/portal/wedding/vendors";

/** The family's vendors, on the wedding a notice is about (CP-26). */
const vendorsHref = (id: string | null): Href => (id ? `${VENDORS}?wedding=${id}` : VENDORS);

/**
 * What a family reads of its wedding's vendors (D-333), by template key. No vendor is named in any of them, as in the
 * emails beside them: that is read on the page each opens.
 */
export const VENDOR_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  "vendor.sent": (entityId) => ({
    title: "AMPM has vendors for you to look at",
    body: "See their work and choose who you like.",
    href: vendorsHref(entityId),
  }),
  "vendor.reminder": (entityId) => ({
    title: "AMPM is waiting to hear who you like",
    body: "Open it to choose, or say none of them feels right.",
    href: vendorsHref(entityId),
  }),
  "vendor.message": (entityId) => ({
    title: "AMPM wrote to you about a vendor",
    body: "Open it to read it and write back.",
    href: entityId ? `/portal/wedding/vendors/${entityId}` : VENDORS,
  }),
};
