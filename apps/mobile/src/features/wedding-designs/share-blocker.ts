import type { DesignPicture, DesignVersion } from "@ampm/core";

import { rightsClearedForClients } from "@/features/hotels-admin/media.format";

export interface ShareBlocker {
  readonly title: string;
  readonly text: string;
}

/** The pictures by their captions, or how many there are when they have none. */
function named(pictures: readonly DesignPicture[]): string {
  const captions = pictures.flatMap(({ caption }) => (caption ? [`“${caption}”`] : []));
  if (captions.length === pictures.length) return captions.join(", ");
  return pictures.length === 1 ? "One picture" : `${pictures.length} pictures`;
}

/**
 * What keeps a draft from the family, as the server decides it: a picture at least, each of them checked and AMPM's to
 * use. Null when nothing does.
 *
 * @example
 * shareBlocker({ pictures: [] })?.title; // "Add a picture first"
 */
export function shareBlocker({ pictures }: Pick<DesignVersion, "pictures">): ShareBlocker | null {
  if (pictures.length === 0) {
    return { title: "Add a picture first", text: "The family decides by looking at it." };
  }
  const refused = pictures.filter(({ scanStatus }) => scanStatus === "rejected");
  if (refused.length > 0) {
    return { title: "Take off what didn’t pass our check", text: named(refused) };
  }
  const unchecked = pictures.filter(({ scanStatus }) => scanStatus === "pending");
  if (unchecked.length > 0) {
    return { title: "Still being checked", text: `${named(unchecked)}. Try again in a moment.` };
  }
  const uncleared = pictures.filter(({ rightsStatus }) => !rightsClearedForClients(rightsStatus));
  if (uncleared.length > 0) {
    return { title: "Say that we may use it", text: `${named(uncleared)}. Change it there first.` };
  }
  return null;
}
