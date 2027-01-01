import { useState } from "react";

import {
  useAddIncidentPhoto,
  useIsOnline,
  usePhoneStanding,
  useRemoveIncidentPhoto,
} from "@ampm/api-client";
import { MAX_INCIDENT_PHOTOS, type Incident } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { useIsCutOff } from "@/features/day-phone/use-is-cut-off";
import { AddPhotoButtons } from "@/features/record-photos/add-photo-buttons";
import { PhotoStrip } from "@/features/record-photos/photo-strip";
import { PhotoWindow } from "@/features/record-photos/photo-window";
import { useSteadyPhotos } from "@/features/record-photos/use-steady-photos";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { IS_FULL, needSignal, onTheWay, photoWords } from "./photos.words";
import type { IncidentPermissions } from "./use-incident-permissions";

export interface IncidentPhotosProps {
  readonly projectId: string;
  readonly incident: Pick<Incident, "id" | "photos">;
  readonly may: Pick<IncidentPermissions, "canReport" | "canRun" | "isMe">;
}

/** What of this phone's own photos of it AMPM hasn't got yet. */
function OnTheWay({ incidentId }: { readonly incidentId: string }) {
  const isOnline = useIsOnline();
  const waiting = usePhoneStanding()?.waiting ?? [];
  const count = waiting.filter(({ photo }) => photo?.incidentId === incidentId).length;
  if (count === 0) return null;
  return (
    <Text className="text-md" testID="photos-on-the-way">
      {onTheWay(count, isOnline)}
    </Text>
  );
}

interface OpenPhotoProps extends IncidentPhotosProps {
  readonly photo: Incident["photos"][number] | null;
  readonly onClose: () => void;
}

/** One of them over the whole window: whoever took it, or runs the wedding, may take it off. */
function OpenPhoto({ projectId, incident, may, photo, onClose }: OpenPhotoProps) {
  const remove = useRemoveIncidentPhoto(projectId);
  const change = useSheetChange(onClose);
  if (photo === null) return null;
  const canTakeOff = may.canRun || (may.canReport && may.isMe(photo.by.id));
  const takeOff = (): void => {
    if (remove.isPending) return;
    const said = { title: "The photo is off", tone: "success" } as const;
    change(remove, { incidentId: incident.id, photoId: photo.id }, () => said);
  };
  return (
    <PhotoWindow
      {...{ photo, onClose }}
      alt={`Photo by ${photo.by.name}`}
      caption={photoWords(photo, new Date())}
      onTakeOff={canTakeOff ? takeOff : undefined}
      isPending={remove.isPending}
    />
  );
}

const Quietly = ({ children }: { readonly children: string }) => (
  <Text tone="muted" className="text-md">
    {children}
  </Text>
);

/**
 * What was photographed of an incident (TW-75, D-416): each in small, what still waits on this phone, and the way to add
 * one, which needs no signal on a phone that keeps the wedding. Nothing where there is none and none may be added.
 *
 *   <IncidentPhotos projectId={projectId} incident={incident} may={may} />
 */
export function IncidentPhotos({ projectId, incident, may }: IncidentPhotosProps) {
  const [openId, setOpen] = useState<string | null>(null);
  const isCutOff = useIsCutOff();
  const add = useAddIncidentPhoto(projectId);
  const photos = useSteadyPhotos(incident.photos);
  const incidentId = incident.id;
  const isFull = photos.length >= MAX_INCIDENT_PHOTOS;
  if (photos.length === 0 && !may.canReport) return null;
  return (
    <Stack gap={3} testID="incident-photos">
      {photos.length > 0 && isCutOff ? (
        <Quietly>{needSignal(photos.length)}</Quietly>
      ) : (
        <PhotoStrip
          photos={photos}
          labelOf={(photo) => `Photo by ${photoWords(photo, new Date())}`}
          onOpen={setOpen}
        />
      )}
      <OnTheWay incidentId={incidentId} />
      {may.canReport && !isFull ? (
        <AddPhotoButtons
          onAdd={(photo) => add.mutateAsync({ incidentId, ...photo })}
          isPending={add.isPending}
        />
      ) : null}
      {may.canReport && isFull ? <Quietly>{IS_FULL}</Quietly> : null}
      <OpenPhoto
        {...{ projectId, incident, may }}
        photo={photos.find(({ id }) => id === openId) ?? null}
        onClose={() => setOpen(null)}
      />
    </Stack>
  );
}
