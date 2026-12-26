import type { AddIncidentPhoto } from "@ampm/api-client";
import type { IconName } from "@ampm/ui";

export type PhotoSource = "camera" | "library";

/** A way to add a photo, as its button says it. */
export interface PhotoWay {
  readonly source: PhotoSource;
  readonly label: string;
  readonly icon: IconName;
}

/** Null where nothing was taken or picked after all. */
export type TakePhoto = (source: PhotoSource) => Promise<AddIncidentPhoto["picture"] | null>;
