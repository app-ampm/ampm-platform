import { uuid } from "expo";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { useAddIncidentPhoto, useIsOnline, usePhoneStanding } from "@ampm/api-client";
import { isAppError, MAX_INCIDENT_PHOTOS, type Incident, type IncidentPhoto } from "@ampm/core";
import { Button, cn, focusRingStyles, Icon, Row, Stack, Text, useToast } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";
import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";

import { PhotoViewer } from "./photo-viewer";
import { IS_FULL, needSignal, onTheWay, photoWords } from "./photos.words";
import { PHOTO_WAYS, takePhoto } from "./take-photo";
import type { PhotoSource } from "./take-photo.types";
import type { IncidentPermissions } from "./use-incident-permissions";
import { useSteadyPhotos } from "./use-steady-photos";

export interface IncidentPhotosProps {
  readonly projectId: string;
  readonly incident: Pick<Incident, "id" | "photos">;
  readonly may: Pick<IncidentPermissions, "canReport" | "canRun" | "isMe">;
}

interface StripProps {
  readonly photos: readonly IncidentPhoto[];
  readonly onOpen: (photoId: string) => void;
}

/** Each in small, to open one over the whole window. */
function Strip({ photos, onOpen }: StripProps) {
  const now = new Date();
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {photos.map((photo) => (
        <Pressable
          key={photo.id}
          accessibilityRole="button"
          accessibilityLabel={`Photo by ${photoWords(photo, now)}`}
          onPress={() => onOpen(photo.id)}
          className={cn("h-20 w-20 overflow-hidden rounded-lg", focusRingStyles)}
          testID={`photo-${photo.id}`}
        >
          <MediaImage
            uri={photo.thumbnailUrl}
            alt=""
            radius="none"
            cachePolicy="memory"
            className="h-full w-full"
          />
        </Pressable>
      ))}
    </View>
  );
}

/** What of this phone's own photos of it AMPM hasn't got yet. */
function OnTheWay({ incidentId }: { readonly incidentId: string }) {
  const isOnline = useIsOnline();
  const waiting = usePhoneStanding()?.waiting ?? [];
  const count = waiting.filter(({ photo }) => photo?.incidentId === incidentId).length;
  if (count === 0) return null;
  return (
    <Row gap={2} align="center" testID="photos-on-the-way">
      <Icon name="clock" size="sm" />
      <Text weight="semibold">{onTheWay(count, isOnline)}</Text>
    </Row>
  );
}

function AddButtons({ projectId, incidentId }: { projectId: string; incidentId: string }) {
  const add = useAddIncidentPhoto(projectId);
  const toast = useToast();
  const refused = (error: unknown): void => {
    const title = isAppError(error) ? error.message : "That photo didn’t reach us. Try again.";
    toast.show({ title, tone: "danger" });
  };
  const take = (source: PhotoSource): void => {
    const photoId = uuid.v4();
    void takePhoto(source)
      .then((picture) => picture && add.mutateAsync({ incidentId, photoId, picture }))
      .catch(refused);
  };
  return (
    <Row gap={2.5} wrap>
      {PHOTO_WAYS.map(({ source, label, icon }, index) => (
        <Button
          key={source}
          variant={index === 0 ? "secondary" : "ghost"}
          size="sm"
          icon={icon}
          loading={add.isPending}
          onPress={() => take(source)}
          testID={`photo-from-${source}`}
        >
          {label}
        </Button>
      ))}
    </Row>
  );
}

/**
 * What was photographed of an incident (TW-75, D-416): each in small, what still waits on this phone, and the way to add
 * one, which needs no signal on a phone that keeps the wedding. Nothing where there is none and none may be added.
 *
 *   <IncidentPhotos projectId={projectId} incident={incident} may={may} />
 */
export function IncidentPhotos({ projectId, incident, may }: IncidentPhotosProps) {
  const [openId, setOpen] = useState<string | null>(null);
  const isCutOff = useIsCutOff();
  const photos = useSteadyPhotos(incident.photos);
  const isFull = photos.length >= MAX_INCIDENT_PHOTOS;
  const open = photos.find(({ id }) => id === openId) ?? null;
  if (photos.length === 0 && !may.canReport) return null;
  return (
    <Stack gap={3} testID="incident-photos">
      {photos.length > 0 && isCutOff ? (
        <Text tone="muted">{needSignal(photos.length)}</Text>
      ) : (
        <Strip photos={photos} onOpen={setOpen} />
      )}
      <OnTheWay incidentId={incident.id} />
      {may.canReport && !isFull ? <AddButtons {...{ projectId }} incidentId={incident.id} /> : null}
      {may.canReport && isFull ? <Text tone="muted">{IS_FULL}</Text> : null}
      <PhotoViewer
        {...{ projectId, incidentId: incident.id, photo: open }}
        canTakeOff={open !== null && (may.canRun || (may.canReport && may.isMe(open.by.id)))}
        onClose={() => setOpen(null)}
      />
    </Stack>
  );
}
