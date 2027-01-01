import { useRouter } from "expo-router";

import type { PageLink } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { HOTEL_RECORD_PATHNAME, type HotelRecordSection } from "./hotel-record.format";

export interface HotelLinks {
  /** The hotel's form: one for each hotel, so in a browser one left half filled comes back with its words. */
  readonly edit: PageLink;
  /** The hotel as its clients have it (D-236). */
  readonly preview: PageLink;
  /** Another of the hotel's pages, in place of this one, so back always returns to the hotels. */
  readonly section: (section: HotelRecordSection) => PageLink;
}

/**
 * The ways on from one of a hotel's pages, the same from its header, its cards and its lists.
 *
 *   const { edit, preview, section } = useHotelLinks(hotelId);
 *   <Button {...section("rates")}>Open the rates</Button>
 */
export function useHotelLinks(hotelId: string): HotelLinks {
  const router = useRouter();
  const link = usePageLink();
  const params = { hotelId };
  const form = { pathname: "/hotels-admin/[hotelId]/edit", params } as const;
  return {
    edit: { href: form, onPress: () => router.navigate(form, { dangerouslySingular: true }) },
    preview: link({ pathname: "/hotels-admin/[hotelId]/preview", params }),
    section: (section) => {
      const href = { pathname: HOTEL_RECORD_PATHNAME[section], params };
      return { href, onPress: () => router.replace(href) };
    },
  };
}
