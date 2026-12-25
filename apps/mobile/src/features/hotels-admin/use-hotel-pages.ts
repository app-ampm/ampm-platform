import { useRouter } from "expo-router";

import type { HotelStaffView } from "@ampm/core";
import type { PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface HotelPages {
  readonly linkTo: (hotelId: HotelStaffView["id"]) => PageLink;
  readonly create: PageLink;
}

/** The pages the hotels lead to: a hotel's own, and the one a hotel is added on. */
export function useHotelPages(): HotelPages {
  const router = useRouter();
  const link = usePageLink();
  return {
    linkTo: (hotelId) => link({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } }),
    // One form at a time: in a browser, one left half filled under other pages comes back with its words.
    create: {
      href: "/hotels-admin/new",
      onPress: () => router.navigate("/hotels-admin/new", { dangerouslySingular: true }),
    },
  };
}
