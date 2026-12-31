import { useState } from "react";

import { useMediaUrl } from "@ampm/api-client";
import { PictureViewer, Row, Stack, Text } from "@ampm/ui";

import { DayButton } from "@/features/wedding-day/day-button";

export interface PhotoWindowProps {
  /** Null while none is looked at. */
  readonly photo: { readonly id: string; readonly webUrl: string } | null;
  readonly alt: string;
  readonly caption?: string | undefined;
  /** Takes it off for good; undefined for whoever may not. */
  readonly onTakeOff: (() => void) | undefined;
  readonly isPending: boolean;
  readonly onClose: () => void;
}

interface TakeOffProps {
  readonly isPending: boolean;
  readonly onTakeOff: () => void;
}

/** Asked here and not over the picture: a second window would close with the first on an iPhone (D-398). */
function TakeOff({ isPending, onTakeOff }: TakeOffProps) {
  const [isAsked, setAsked] = useState(false);
  if (!isAsked) {
    return (
      <DayButton
        variant="secondary"
        atDesk="sm"
        icon="trash"
        onPress={() => setAsked(true)}
        testID="photo-off"
      >
        Take it off
      </DayButton>
    );
  }
  return (
    <Stack gap={3} align="center">
      <Text>Take this photo off? It can’t be put back.</Text>
      <Row gap={2.5}>
        <DayButton
          variant="destructive"
          loading={isPending}
          onPress={onTakeOff}
          testID="photo-off-yes"
        >
          Take it off
        </DayButton>
        <DayButton variant="secondary" onPress={() => setAsked(false)} testID="photo-off-no">
          Keep it
        </DayButton>
      </Row>
    </Stack>
  );
}

/**
 * One photo of a record over the whole window, with the way to take it off.
 *
 *   <PhotoWindow {...{ photo, alt, isPending }} onTakeOff={takeOff} onClose={close} />
 */
export function PhotoWindow(props: PhotoWindowProps) {
  const { photo, alt, caption, onTakeOff, isPending, onClose } = props;
  const resolve = useMediaUrl();
  if (photo === null) return null;
  return (
    <PictureViewer
      open
      onClose={onClose}
      source={{ uri: resolve(photo.webUrl) ?? undefined }}
      alt={alt}
      caption={caption}
      cachePolicy="memory"
      testID="photo-viewer"
    >
      {onTakeOff ? <TakeOff isPending={isPending} onTakeOff={onTakeOff} /> : null}
    </PictureViewer>
  );
}
