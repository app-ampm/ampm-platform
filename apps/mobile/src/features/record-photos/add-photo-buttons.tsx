import { uuid } from "expo";

import type { TakenPicture } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Row, useToast } from "@ampm/ui";

import { DayButton } from "@/features/wedding-day/day-button";

import { PHOTO_WAYS, takePhoto } from "./take-photo";
import type { PhotoSource } from "./take-photo.types";

export interface AddPhotoButtonsProps {
  /** Keeps it under the id it got where it was taken, so that one that is sent twice is there once. */
  readonly onAdd: (photo: {
    readonly photoId: string;
    readonly picture: TakenPicture;
  }) => Promise<unknown>;
  readonly isPending: boolean;
}

/**
 * The ways to add a photo to a record: the camera and the phone's own pictures, or a file in a browser.
 *
 *   <AddPhotoButtons onAdd={(photo) => add.mutateAsync({ itemId, ...photo })} isPending={add.isPending} />
 */
export function AddPhotoButtons({ onAdd, isPending }: AddPhotoButtonsProps) {
  const toast = useToast();
  const refused = (error: unknown): void => {
    const title = isAppError(error) ? error.message : "That photo didn’t reach us. Try again.";
    toast.show({ title, tone: "danger" });
  };
  const take = (source: PhotoSource): void => {
    const photoId = uuid.v4();
    void takePhoto(source)
      .then((picture) => picture && onAdd({ photoId, picture }))
      .catch(refused);
  };
  return (
    <Row gap={2.5} wrap>
      {PHOTO_WAYS.map(({ source, label, icon }) => (
        <DayButton
          key={source}
          variant="link"
          atDesk="sm"
          icon={icon}
          loading={isPending}
          onPress={() => take(source)}
          testID={`photo-from-${source}`}
        >
          {label}
        </DayButton>
      ))}
    </Row>
  );
}
