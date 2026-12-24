import type { DesignVersion } from "@ampm/core";

import { pictureBlocker, type ShareBlocker } from "@/features/shown-versions/share-blocker";

/**
 * What keeps a design's draft from the family, as the server decides it: a picture at least, each of them checked and
 * AMPM's to use. Null when nothing does.
 *
 * @example
 * shareBlocker({ pictures: [] })?.title; // "Add a picture first"
 */
export const shareBlocker = ({ pictures }: Pick<DesignVersion, "pictures">): ShareBlocker | null =>
  pictures.length === 0
    ? { title: "Add a picture first", text: "The family decides by looking at it." }
    : pictureBlocker(pictures);
