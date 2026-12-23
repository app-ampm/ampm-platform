import { useState } from "react";

import { isAppError, type MediaRightsStatus, type MediaVisibility } from "@ampm/core";
import { Button, Sheet, useToast } from "@ampm/ui";

import { MediaDetailsFields, type MediaDraft } from "./media-details-fields";
import type { MediaItem, VisibilityChoices } from "./media.format";

/** What the sheet sends of one photo or video. */
interface MediaChange<Visibility extends MediaVisibility> {
  readonly mediaId: string;
  readonly body: {
    readonly caption: string | null;
    readonly visibility: Visibility;
    readonly rightsStatus: MediaRightsStatus;
  };
}

export interface MediaEditSheetProps<Visibility extends MediaVisibility> {
  /** The one being changed; null while the sheet is closed. */
  readonly media: MediaItem<Visibility> | null;
  /** The mutation that saves it, where the photos are kept. */
  readonly update: {
    readonly isPending: boolean;
    readonly mutate: (
      change: MediaChange<Visibility>,
      callbacks: { readonly onSuccess: () => void; readonly onError: (error: Error) => void },
    ) => void;
  };
  readonly visibilities: VisibilityChoices<Visibility>;
  readonly onClose: () => void;
}

/** The edit form's state and submission; kept out of the view so each stays small. */
function useMediaEditForm<Visibility extends MediaVisibility>({
  media,
  update,
  visibilities,
  onClose,
}: MediaEditSheetProps<Visibility>) {
  const toast = useToast();
  const draftFrom = (item: MediaItem<Visibility> | null): MediaDraft<Visibility> => ({
    caption: item?.caption ?? "",
    visibility: item?.visibility ?? visibilities[0],
    rights: item?.rightsStatus ?? "consent_required",
  });
  const [draft, setDraft] = useState(() => draftFrom(media));
  const [opened, setOpened] = useState(media);
  // Each opening starts from the photo as it is saved, the same one opened twice included.
  if (media !== opened) {
    setOpened(media);
    if (media) setDraft(draftFrom(media));
  }
  const submit = (): void => {
    if (!media || update.isPending) return;
    const label = media.kind === "video" ? "Video" : "Photo";
    update.mutate(
      {
        mediaId: media.id,
        body: {
          caption: draft.caption.trim() || null,
          visibility: draft.visibility,
          rightsStatus: draft.rights,
        },
      },
      {
        onSuccess: () => {
          toast.show({ title: `${label} updated`, tone: "success" });
          onClose();
        },
        // The server enforces GP-20 (client visibility needs cleared rights); surface its message.
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : `Could not save the ${label.toLowerCase()}`,
            tone: "danger",
          }),
      },
    );
  };
  return {
    draft,
    set: (patch: Partial<MediaDraft<Visibility>>): void =>
      setDraft((prev) => ({ ...prev, ...patch })),
    pending: update.isPending,
    submit,
  };
}

/**
 * Edit one photo or video (H1.1): its caption, who can see it and its rights. An asset only reaches clients
 * when its rights are cleared (GP-20, server-enforced); the form warns before a save the server would refuse.
 *
 *   <MediaEditSheet media={editing} update={useUpdateMedia(hotelId)} visibilities={VISIBILITY_OPTIONS} onClose={close} />
 */
export function MediaEditSheet<Visibility extends MediaVisibility>(
  props: MediaEditSheetProps<Visibility>,
) {
  const { media, visibilities, onClose } = props;
  const { draft, set, pending, submit } = useMediaEditForm(props);
  return (
    <Sheet
      open={media !== null}
      onClose={onClose}
      title={media?.kind === "video" ? "Edit video" : "Edit photo"}
      size="full"
      testID="media-edit"
      footer={
        <Button fullWidth loading={pending} onPress={submit} testID="media-edit-submit">
          {media?.kind === "video" ? "Save video" : "Save photo"}
        </Button>
      }
    >
      {/* Render the fields only while open, so the option labels don't sit in the tree behind the row. */}
      {media ? (
        <MediaDetailsFields draft={draft} visibilities={visibilities} onChange={set} />
      ) : null}
    </Sheet>
  );
}
