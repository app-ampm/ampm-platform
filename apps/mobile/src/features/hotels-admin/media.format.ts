import {
  capitalised,
  countWord,
  type MediaAssetView,
  type MediaKind,
  type MediaRightsStatus,
  type MediaScanStatus,
  type MediaVisibility,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/*
 * Presentation helpers for photos and film, a hotel's (H1.1) or a vendor's (D-329): how a photo's scan state,
 * who-can-see-it and rights read, and the option lists the staff pick from. No fetching, no rules: the GP-20
 * gate is the server's; `rightsClearedForClients` only mirrors it to warn before a rejected save.
 */

const SCAN_LABEL: Record<MediaScanStatus, string> = {
  pending: "Being checked",
  clean: "Ready",
  rejected: "Rejected",
};
const SCAN_TONE: Record<MediaScanStatus, StatusTone> = {
  pending: "warning",
  clean: "success",
  rejected: "danger",
};
export function scanStatusLabel(status: MediaScanStatus): string {
  return SCAN_LABEL[status];
}
export function scanStatusTone(status: MediaScanStatus): StatusTone {
  return SCAN_TONE[status];
}

const VISIBILITY_LABEL: Record<MediaVisibility, string> = {
  internal: "Only the team",
  client: "Clients",
  demo: "Demos",
  public: "Everyone",
};
const VISIBILITY_TONE: Record<MediaVisibility, StatusTone> = {
  internal: "info",
  client: "info",
  demo: "info",
  public: "info",
};
export function visibilityLabel(visibility: MediaVisibility): string {
  return VISIBILITY_LABEL[visibility];
}
export function visibilityTone(visibility: MediaVisibility): StatusTone {
  return VISIBILITY_TONE[visibility];
}

const RIGHTS_LABEL: Record<MediaRightsStatus, string> = {
  owned: "Owned",
  licensed: "Licensed",
  consent_required: "Needs consent",
  consent_obtained: "Consent given",
};
const RIGHTS_TONE: Record<MediaRightsStatus, StatusTone> = {
  owned: "success",
  licensed: "success",
  consent_required: "danger",
  consent_obtained: "success",
};
export function rightsLabel(rights: MediaRightsStatus): string {
  return RIGHTS_LABEL[rights];
}
export function rightsTone(rights: MediaRightsStatus): StatusTone {
  return RIGHTS_TONE[rights];
}

/** Who can be let see one, in a sensible order: a new photo starts with the first. */
export type VisibilityChoices<Visibility extends MediaVisibility = MediaVisibility> = readonly [
  Visibility,
  ...Visibility[],
];

/** The options the staff picker offers, each enum in a sensible order. */
export const VISIBILITY_OPTIONS: VisibilityChoices = ["internal", "client", "demo", "public"];
export const RIGHTS_OPTIONS: readonly MediaRightsStatus[] = [
  "owned",
  "licensed",
  "consent_obtained",
  "consent_required",
];

/** Whether a photo's rights are cleared enough to be shown to clients (GP-20, mirrored from the server). */
export function rightsClearedForClients(rights: MediaRightsStatus): boolean {
  return rights === "owned" || rights === "licensed" || rights === "consent_obtained";
}

/** Whether a chosen visibility is client-facing (anything beyond internal). */
export function isClientFacing(visibility: MediaVisibility): boolean {
  return visibility !== "internal";
}

/** One photo or video as the manager's rows and sheets take it: a hotel's, or a vendor's (D-329). */
export interface MediaItem<Visibility extends MediaVisibility = MediaVisibility> extends Pick<
  MediaAssetView,
  "id" | "kind" | "caption" | "scanStatus" | "rightsStatus"
> {
  readonly visibility: Visibility;
  /** A signed link its list came with, null while it has none. Left out, the thumbnail asks for one itself. */
  readonly thumbnailUrl?: string | null | undefined;
}

/** The name a photo or video goes by in the manager: its caption, or what it is. */
export function mediaName(media: Pick<MediaItem, "caption" | "kind">): string {
  return media.caption ?? (media.kind === "video" ? "Untitled video" : "Untitled photo");
}

/** One line of a hotel's photos-and-film summary: how many of a kind, and how many still need a yes. */
export interface MediaRightsLine {
  readonly kind: MediaKind;
  readonly count: number;
  readonly needConsent: number;
}

/** The photos-and-film summary: photos then videos, each with the consent still owed. */
export function mediaRightsSummary(items: readonly MediaAssetView[]): MediaRightsLine[] {
  return (["image", "video"] as const).flatMap((kind) => {
    const ofKind = items.filter((item) => item.kind === kind);
    if (ofKind.length === 0) return [];
    const needConsent = ofKind.filter((item) => !rightsClearedForClients(item.rightsStatus)).length;
    return [{ kind, count: ofKind.length, needConsent }];
  });
}

const KIND_NOUN: Record<MediaKind, readonly [string, string]> = {
  image: ["photo", "photos"],
  video: ["video", "videos"],
};

/**
 * The heading over a hotel's photos and film.
 *
 * @example
 * mediaHeading(items); // "Five photos and one video"
 */
export function mediaHeading(items: readonly MediaAssetView[]): string {
  const kinds = mediaRightsSummary(items).map(
    ({ kind, count }) => `${countWord(count)} ${KIND_NOUN[kind][count === 1 ? 0 : 1]}`,
  );
  return kinds.length > 0 ? capitalised(kinds.join(" and ")) : "Photos and film";
}

/**
 * What a summary line says: "41 photos, cleared", or what is owed: "2 photos still need a yes", "One video
 * still needs a yes".
 */
export function mediaRightsText({ kind, count, needConsent }: MediaRightsLine): string {
  const [one, many] = KIND_NOUN[kind];
  if (needConsent === 0) return `${count} ${count === 1 ? one : many}, cleared`;
  return needConsent === 1
    ? `One ${one} still needs a yes`
    : `${needConsent} ${many} still need a yes`;
}

/**
 * Whether a hotel's photos let it go on the website: `none` without a photo, `owed` while any photo or
 * video still needs consent, else `cleared`.
 *
 * @example
 * photoClearance(media.items); // "owed"
 */
export function photoClearance(items: readonly MediaAssetView[]): "none" | "owed" | "cleared" {
  if (items.some((item) => !rightsClearedForClients(item.rightsStatus))) return "owed";
  return items.some((item) => item.kind === "image") ? "cleared" : "none";
}
