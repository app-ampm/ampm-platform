import { useHotelMedia, useStaffAccess, useUpdateHotel } from "@ampm/api-client";
import { isAppError, type HotelStaffDetail } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { photoClearance } from "./media.format";

export interface WebsiteLock {
  readonly isLocked: boolean;
  /** Why it is locked, or what the switch does. */
  readonly note: string;
}

const LOCK_NOTE = {
  unknown: "Checking its photos…",
  none: "Add a photo first.",
  owed: "Clear the photos first.",
  cleared: "The website shows the photos everyone may see.",
} as const;

/**
 * Whether the website switch is locked (Admin-Hotels): a hotel goes on the website only once its photos
 * are cleared. One that is already on can always be taken off.
 *
 *   const lock = useWebsiteLock(hotel.id, hotel.publicShowcase);
 */
export function useWebsiteLock(hotelId: string, isOn: boolean): WebsiteLock {
  const media = useHotelMedia(hotelId);
  const state = media.data ? photoClearance(media.data.items) : "unknown";
  return { isLocked: !isOn && state !== "cleared", note: LOCK_NOTE[state] };
}

/**
 * The website switch of a hotel: whether it is on, whether it may be changed, and the change itself.
 *
 *   const website = useWebsiteSwitch(hotel);
 *   <Toggle value={website.isOn} disabled={website.isDisabled} onValueChange={website.set} />
 */
export function useWebsiteSwitch(hotel: Pick<HotelStaffDetail, "id" | "name" | "publicShowcase">) {
  const toast = useToast();
  const update = useUpdateHotel();
  const canEdit = useStaffAccess().can("hotels.hotel_profiles_client_fields.update");
  const lock = useWebsiteLock(hotel.id, hotel.publicShowcase);
  const isOn = update.isPending
    ? update.variables.body.publicShowcase === true
    : hotel.publicShowcase;
  const set = (publicShowcase: boolean): void => {
    if (update.isPending) return;
    update.mutate(
      { hotelId: hotel.id, body: { publicShowcase } },
      {
        onSuccess: () =>
          toast.show({
            title: publicShowcase
              ? `${hotel.name} is on the website`
              : `${hotel.name} is off the website`,
            tone: "success",
          }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not change the website",
            tone: "danger",
          }),
      },
    );
  };
  return {
    isOn,
    isLocked: lock.isLocked,
    note: lock.note,
    isDisabled: lock.isLocked || !canEdit,
    set,
  };
}
