import type { MediaAssetView } from "@ampm/core";

/*
 * What a hotel needs before clients see it: words for them, a place that is switched on, a room or a
 * venue, and a photo they can see. It only informs: the hotel form asks before it switches on a hotel that
 * lacks one, and the hotel form review lists them after a merge (D-198). Pure.
 */

/** One thing a hotel needs before clients see it, and whether it is there. */
export interface ReadinessLine {
  readonly key: "description" | "destination" | "roomOrVenue" | "photo";
  readonly label: string;
  readonly isDone: boolean;
}

export interface ReadinessFacts {
  readonly description: string | null;
  readonly isDestinationActive: boolean;
  readonly hasRoomOrVenue: boolean;
  readonly photos: readonly MediaAssetView[];
}

/**
 * A photo clients can see: a clean image, not internal, and not still waiting for a guest's consent.
 *
 * @example
 * isClientPhoto(asset); // true for a clean licensed image shown to clients
 */
export function isClientPhoto(asset: MediaAssetView): boolean {
  return (
    asset.kind === "image" &&
    asset.scanStatus === "clean" &&
    asset.visibility !== "internal" &&
    asset.rightsStatus !== "consent_required"
  );
}

/**
 * The lines of the check, done or not.
 *
 * @example
 * clientReadiness(facts).filter((line) => !line.isDone);
 */
export function clientReadiness(facts: ReadinessFacts): ReadinessLine[] {
  return [
    {
      key: "description",
      label: "A few words for clients",
      isDone: (facts.description ?? "").trim() !== "",
    },
    {
      key: "destination",
      label: "A place that is switched on",
      isDone: facts.isDestinationActive,
    },
    { key: "roomOrVenue", label: "At least one room or venue", isDone: facts.hasRoomOrVenue },
    {
      key: "photo",
      label: "At least one photo clients can see",
      isDone: facts.photos.some(isClientPhoto),
    },
  ];
}
