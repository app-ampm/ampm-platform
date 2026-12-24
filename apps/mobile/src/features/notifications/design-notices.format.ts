import type { Href } from "expo-router";

import type { NoticeTemplate } from "./notices.format";

const DESIGNS: Href = "/portal/wedding/designs";

/**
 * What a family reads of its wedding's designs (D-337), by template key. That a version waits for their answer they read
 * as they do of every approval. No design is named, as in the email beside it: that is read on the page it opens.
 */
export const DESIGN_NOTICES: Readonly<Record<string, NoticeTemplate>> = {
  "design.message": (entityId) => ({
    title: "AMPM wrote to you about a design",
    body: "Open it to read it and write back.",
    href: entityId ? `/portal/wedding/designs/${entityId}` : DESIGNS,
  }),
};
