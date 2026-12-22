import { useState } from "react";

import { useHotelMedia, useStaffDestinations } from "@ampm/api-client";
import type { HotelStaffDetail } from "@ampm/core";

import type { HotelProfileDraft } from "./hotel-profile.form";
import { clientReadiness, type ReadinessLine } from "./hotel-readiness";
import type { SwitchOnSheetProps } from "./switch-on-sheet";
import type { HotelProfileForm } from "./use-hotel-profile-form";

/**
 * What clients would miss if this save switched the hotel on; none when it doesn't. Its photos and its
 * place are read apart: while either is unknown it is not called missing.
 */
function useMissingForClients(
  hotel: HotelStaffDetail | null,
  draft: HotelProfileDraft,
): readonly ReadinessLine[] {
  const isSwitchingOn = draft.status === "active" && hotel?.status !== "active";
  const media = useHotelMedia(hotel?.id ?? "", { enabled: isSwitchingOn && hotel !== null });
  const place = useStaffDestinations().data?.find((item) => item.id === draft.destinationId);
  if (!isSwitchingOn) return [];
  const arePhotosKnown = hotel === null || media.data !== undefined;
  return clientReadiness({
    description: draft.descriptionClient,
    isDestinationActive: place === undefined || place.status === "active",
    hasRoomOrVenue: hotel !== null && hotel.rooms.length + hotel.venues.length > 0,
    photos: media.data?.items ?? [],
  }).filter((line) => !line.isDone && (line.key !== "photo" || arePhotosKnown));
}

export interface SwitchOn {
  /** Save, asking first when it would show clients a hotel that lacks something they need. */
  readonly onSave: () => void;
  readonly sheet: SwitchOnSheetProps;
}

/**
 * The question before a hotel is switched on for clients while something they need is missing. Fields to
 * correct come first, as on any save; yes then saves it as it is.
 *
 *   const switchOn = useSwitchOn(hotel, form, save);
 *   <SwitchOnSheet {...switchOn.sheet} />
 */
export function useSwitchOn(
  hotel: HotelStaffDetail | null,
  form: Pick<HotelProfileForm, "fields" | "check">,
  save: () => void,
): SwitchOn {
  const { draft } = form.fields;
  const missing = useMissingForClients(hotel, draft);
  const [isAsking, setAsking] = useState(false);
  return {
    onSave: () => {
      if (missing.length === 0) save();
      else if (form.check()) setAsking(true);
    },
    sheet: {
      open: isAsking,
      hotelName: draft.name.trim(),
      missing,
      onClose: () => setAsking(false),
      onConfirm: () => {
        setAsking(false);
        save();
      },
    },
  };
}
