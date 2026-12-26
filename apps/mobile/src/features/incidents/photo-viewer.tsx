import { useState } from "react";

import { useMediaUrl, useRemoveIncidentPhoto } from "@ampm/api-client";
import type { IncidentPhoto } from "@ampm/core";
import { Button, PictureViewer, Row, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { photoWords } from "./photos.words";

export interface PhotoViewerProps {
  readonly projectId: string;
  readonly incidentId: string;
  /** Null while none is looked at. */
  readonly photo: IncidentPhoto | null;
  /** Whether it is theirs to take off. */
  readonly canTakeOff: boolean;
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
      <Button
        variant="paper"
        size="sm"
        icon="trash"
        onPress={() => setAsked(true)}
        testID="photo-off"
      >
        Take it off
      </Button>
    );
  }
  return (
    <Stack gap={3} align="center">
      <Text>Take this photo off? It can’t be put back.</Text>
      <Row gap={2.5}>
        <Button
          variant="destructive"
          loading={isPending}
          onPress={onTakeOff}
          testID="photo-off-yes"
        >
          Take it off
        </Button>
        <Button variant="paper" onPress={() => setAsked(false)} testID="photo-off-no">
          Keep it
        </Button>
      </Row>
    </Stack>
  );
}

/**
 * One photo of an incident over the whole window, with who took it and the way to take it off.
 *
 *   <PhotoViewer {...{ projectId, incidentId, photo, canTakeOff }} onClose={close} />
 */
export function PhotoViewer(props: PhotoViewerProps) {
  const { projectId, incidentId, photo, canTakeOff, onClose } = props;
  const resolve = useMediaUrl();
  const remove = useRemoveIncidentPhoto(projectId);
  const change = useSheetChange(onClose);
  if (photo === null) return null;
  const takeOff = (): void => {
    if (remove.isPending) return;
    const said = { title: "The photo is off", tone: "success" } as const;
    change(remove, { incidentId, photoId: photo.id }, () => said);
  };
  return (
    <PictureViewer
      open
      onClose={onClose}
      source={{ uri: resolve(photo.webUrl) ?? undefined }}
      alt={`Photo by ${photo.by.name}`}
      caption={photoWords(photo, new Date())}
      cachePolicy="memory"
      testID="photo-viewer"
    >
      {canTakeOff ? <TakeOff isPending={remove.isPending} onTakeOff={takeOff} /> : null}
    </PictureViewer>
  );
}
