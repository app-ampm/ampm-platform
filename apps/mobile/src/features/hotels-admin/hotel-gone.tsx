import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { isAppError, type HotelStaffDetail } from "@ampm/core";
import { EmptyState } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

/** Whether the hotel is not there any more, or not for this person: the server answers 404 to both. */
export const isHotelGone = ({
  data,
  error,
}: Pick<UseQueryResult<HotelStaffDetail>, "data" | "error">): boolean =>
  data === undefined && isAppError(error) && error.code === "not_found";

export interface HotelStillThereProps {
  readonly hotel: Pick<UseQueryResult<HotelStaffDetail>, "data" | "error">;
  /** What the tab shows of the hotel. */
  readonly children: ReactNode;
}

/**
 * A tab of a hotel's page while there is such a hotel. An old link to one that was removed says so on every tab: its
 * photos or files would answer with an empty list, as for a new hotel.
 *
 *   <HotelStillThere hotel={hotel}><MediaBody media={media} /></HotelStillThere>
 */
export function HotelStillThere({ hotel, children }: HotelStillThereProps) {
  const link = usePageLink();
  if (!isHotelGone(hotel)) return children;
  return (
    <EmptyState
      title="This hotel isn’t here"
      description="The link may be old, or the hotel was taken off AMPM’s list."
      action={{ label: "See all hotels", variant: "primary", ...link("/hotels-admin") }}
      testID="hotel-gone"
    />
  );
}
