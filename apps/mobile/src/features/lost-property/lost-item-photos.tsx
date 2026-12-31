import { useState } from "react";

import { useAddLostItemPhoto, useRemoveLostItemPhoto } from "@ampm/api-client";
import { MAX_LOST_ITEM_PHOTOS, type LostItem } from "@ampm/core";
import { Stack } from "@ampm/ui";

import { AddPhotoButtons } from "@/features/record-photos/add-photo-buttons";
import { PhotoPress, PhotoStrip } from "@/features/record-photos/photo-strip";
import { PhotoWindow } from "@/features/record-photos/photo-window";
import { useSteadyPhotos } from "@/features/record-photos/use-steady-photos";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface LostItemPhotosProps {
  readonly projectId: string;
  readonly item: LostItem;
  readonly canChange: boolean;
  /** One is looked at over the whole window. */
  readonly onLook: (photoId: string) => void;
}

/**
 * What something that was found looks like: its first photo large, the others in small, and the way to add one while there is room for more.
 * Nothing where there is none and none may be added.
 *
 *   <LostItemPhotos projectId={projectId} item={item} canChange onLook={setLooked} />
 */
export function LostItemPhotos({ projectId, item, canChange, onLook }: LostItemPhotosProps) {
  const add = useAddLostItemPhoto(projectId);
  const photos = useSteadyPhotos(item.photos);
  const [first, ...others] = photos;
  const canAdd = canChange && photos.length < MAX_LOST_ITEM_PHOTOS;
  if (photos.length === 0 && !canAdd) return null;
  return (
    <Stack gap={3} testID="lost-item-photos">
      {first ? (
        <PhotoPress
          uri={first.webUrl}
          label="Photo 1 of it"
          onPress={() => onLook(first.id)}
          className="h-52 w-full"
          testID={`photo-${first.id}`}
        />
      ) : null}
      {others.length > 0 ? (
        <PhotoStrip
          photos={others}
          labelOf={(photo) => `Photo ${photos.indexOf(photo) + 1} of it`}
          onOpen={onLook}
        />
      ) : null}
      {canAdd ? (
        <AddPhotoButtons
          onAdd={(photo) => add.mutateAsync({ itemId: item.id, ...photo })}
          isPending={add.isPending}
        />
      ) : null}
    </Stack>
  );
}

export interface LostPhotoWindowProps {
  readonly projectId: string;
  readonly item: LostItem;
  readonly photoId: string | null;
  readonly canChange: boolean;
  readonly onClose: () => void;
}

/** One of them over the whole window. */
export function LostPhotoWindow(props: LostPhotoWindowProps) {
  const { projectId, item, photoId, canChange, onClose } = props;
  const remove = useRemoveLostItemPhoto(projectId);
  const change = useSheetChange(onClose);
  const [opened, setOpened] = useState<LostItem["photos"][number] | null>(null);
  const photo = item.photos.find(({ id }) => id === photoId) ?? null;
  // The link it was opened with: reading the page again would load the picture anew.
  if (photo?.id !== opened?.id) setOpened(photo);
  const takeOff = (): void => {
    if (remove.isPending || opened === null) return;
    const said = { title: "The photo is off", tone: "success" } as const;
    change(remove, { itemId: item.id, photoId: opened.id }, () => said);
  };
  return (
    <PhotoWindow
      photo={opened}
      alt={item.what}
      onTakeOff={canChange ? takeOff : undefined}
      isPending={remove.isPending}
      onClose={onClose}
    />
  );
}
