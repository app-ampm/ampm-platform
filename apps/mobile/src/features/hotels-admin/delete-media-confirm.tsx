import { ConfirmSheet } from "@ampm/ui";

import type { MediaItem } from "./media.format";
import type { MediaManager } from "./use-media-manager";

export interface DeleteMediaConfirmProps<Item extends MediaItem> {
  readonly manager: Pick<
    MediaManager<Item>,
    "deleting" | "cancelDelete" | "confirmDelete" | "deletePending"
  >;
  /** What goes with it: "It leaves the hotel, and clients no longer see it." */
  readonly description: string;
}

/** The confirm shown before a photo or video is removed, a hotel's or a vendor's. */
export function DeleteMediaConfirm<Item extends MediaItem>({
  manager,
  description,
}: DeleteMediaConfirmProps<Item>) {
  const { deleting } = manager;
  const noun = deleting?.kind === "video" ? "video" : "photo";
  return (
    <ConfirmSheet
      open={deleting !== null}
      onClose={manager.cancelDelete}
      title={deleting ? `Remove ${deleting.caption ?? `this ${noun}`}?` : "Remove it?"}
      description={description}
      confirmLabel={`Remove ${noun}`}
      destructive
      loading={manager.deletePending}
      onConfirm={manager.confirmDelete}
      testID="media-remove"
    />
  );
}
