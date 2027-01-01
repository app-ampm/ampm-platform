import { useWeddingPlaces } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { useWeddingPlacesPermissions } from "./use-wedding-places-permissions";

/** What a form can offer, and whether it is still being read: an empty list means nothing until then. */
export interface ReadChoices {
  readonly choices: readonly SelectOption<string>[];
  readonly isReading: boolean;
}

interface HotelChoicesOptions {
  /** Whether they are needed now: a sheet asks for them once it is open. */
  readonly enabled: boolean;
  /** Who the record is with already, listed even while the wedding no longer has that hotel. */
  readonly own?: { readonly hotelId: string | null; readonly name: string } | undefined;
}

/**
 * The wedding's hotels as a list's choices; none for someone who reads no hotel of it.
 *
 *   const { choices, isReading } = useHotelChoices(wedding, { enabled: isOpen, own: contract.supplier });
 */
export function useHotelChoices(
  wedding: WeddingProjectStaffView,
  { enabled, own }: HotelChoicesOptions,
): ReadChoices {
  const { canOpen } = useWeddingPlacesPermissions(wedding);
  const places = useWeddingPlaces(wedding.id, { enabled: enabled && canOpen });
  const hotels = (places.data?.hotels ?? []).map(({ hotel }) => ({
    value: hotel.id,
    label: hotel.name,
  }));
  const isMissing = own?.hotelId && !hotels.some(({ value }) => value === own.hotelId);
  return {
    choices: isMissing ? [{ value: own.hotelId ?? "", label: own.name }, ...hotels] : hotels,
    isReading: places.isLoading,
  };
}
