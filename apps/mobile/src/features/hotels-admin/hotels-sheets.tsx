import { useState } from "react";
import { useRouter } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import type { HotelStaffView } from "@ampm/core";

import { InviteHotelSheet } from "../hotel-info-requests/invite-hotel-sheet";
import { RequestUpdatesSheet } from "../hotel-info-requests/request-updates-sheet";
import { useInfoRequestPermissions } from "../hotel-info-requests/use-info-request-permissions";
import { DemoHotelsSheet } from "./demo-hotels-sheet";
import { HotelsMoreSheet } from "./hotels-more-sheet";
import { useDestinationPermissions } from "./use-destination-permissions";

/** The sheets of the hotels page; one is open at a time. */
type OpenSheet = "invite" | "updates" | "demo" | "more";

/**
 * The page's sheets: which one is open, and the ways out of it: to Destinations when there is none to file
 * a hotel under yet, and from a hotel already in the catalogue to its page.
 */
export function useHotelsSheets() {
  const router = useRouter();
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const { canCreate: canAddDestination } = useDestinationPermissions();
  const { canCreate: canInvite } = useInfoRequestPermissions();
  const close = (): void => setSheet(null);
  const addDestination = (): void => {
    close();
    router.push("/hotels-admin/destinations");
  };
  return {
    sheet,
    show: (next: OpenSheet) => (): void => setSheet(next),
    close,
    canInvite,
    onAddDestination: canAddDestination ? addDestination : undefined,
    openDetails: (hotelId: string): void =>
      router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } }),
  };
}

export type HotelsSheetsState = ReturnType<typeof useHotelsSheets>;

/** The page's sheets themselves, over it. */
export function HotelsSheets({
  state,
  hotels,
}: {
  readonly state: HotelsSheetsState;
  /** The loaded hotels, which "Ask hotels for updates" offers. */
  readonly hotels: readonly HotelStaffView[];
}) {
  const { sheet, show, close, canInvite, onAddDestination } = state;
  const canEditProfiles = useStaffAccess().can("hotels.hotel_profiles_client_fields.update");
  return (
    <>
      <HotelsMoreSheet
        open={sheet === "more"}
        onClose={close}
        onDemoHotels={show("demo")}
        onInvite={canInvite ? show("invite") : undefined}
        onRequestUpdates={canInvite ? show("updates") : undefined}
      />
      <InviteHotelSheet
        open={sheet === "invite"}
        onClose={close}
        onOpenHotel={state.openDetails}
        onAddDestination={onAddDestination}
      />
      <RequestUpdatesSheet open={sheet === "updates"} hotels={hotels} onClose={close} />
      <DemoHotelsSheet open={sheet === "demo"} canEdit={canEditProfiles} onClose={close} />
    </>
  );
}
