import { useState } from "react";

import { useToast } from "@ampm/ui";

import type { MediaItem } from "./media.format";

/** The mutation that takes one off, where the photos are kept. */
export interface MediaRemoval {
  readonly isPending: boolean;
  readonly mutate: (
    mediaId: string,
    callbacks: { readonly onSuccess: () => void; readonly onError: () => void },
  ) => void;
}

export interface MediaManager<Item extends MediaItem = MediaItem> {
  /** The one open in the edit sheet. */
  readonly editing: Item | null;
  readonly startEdit: (media: Item) => void;
  readonly closeEdit: () => void;
  /** The one being asked about before it goes. */
  readonly deleting: Item | null;
  readonly startDelete: (media: Item) => void;
  readonly cancelDelete: () => void;
  readonly confirmDelete: () => void;
  readonly deletePending: boolean;
  /** Counts the add sheet's openings: as its `key`, a slow upload of an earlier one never closes a later one. */
  readonly addSession: number;
  readonly isAdding: boolean;
  readonly startAdd: () => void;
  readonly closeAdd: () => void;
}

/** Whether the add sheet is open, and how often it was opened. */
function useAddSession() {
  const [isAdding, setAdding] = useState(false);
  const [addSession, setSession] = useState(0);
  return {
    addSession,
    isAdding,
    startAdd: (): void => {
      setSession((count) => count + 1);
      setAdding(true);
    },
    closeAdd: (): void => setAdding(false),
  };
}

/**
 * What is open on a page of photos, a hotel's or a vendor's: the add sheet, the edit sheet, or the question before
 * one goes.
 *
 *   const manager = useMediaManager<MediaAssetView>(useDeleteMedia(hotelId));
 */
export function useMediaManager<Item extends MediaItem>(remove: MediaRemoval): MediaManager<Item> {
  const toast = useToast();
  const [editing, setEditing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const confirmDelete = (): void => {
    if (!deleting || remove.isPending) return;
    const noun = deleting.kind === "video" ? "video" : "photo";
    const name = deleting.caption ?? (deleting.kind === "video" ? "The video" : "The photo");
    remove.mutate(deleting.id, {
      onSuccess: () => {
        toast.show({ title: `${name} was removed`, tone: "success" });
        setDeleting(null);
      },
      onError: () => toast.show({ title: `Could not remove the ${noun}`, tone: "danger" }),
    });
  };
  return {
    editing,
    startEdit: setEditing,
    closeEdit: () => setEditing(null),
    deleting,
    startDelete: setDeleting,
    cancelDelete: () => setDeleting(null),
    confirmDelete,
    deletePending: remove.isPending,
    ...useAddSession(),
  };
}
