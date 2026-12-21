import type {
  DestinationBrowseItem,
  EntitlementModule,
  HotelEnquiryClientView,
  HotelView,
  MeResponse,
  SavedHotelView,
  WeddingDetailsView,
} from "@ampm/core";

import {
  clientMe,
  fakeApi,
  hotelFixture,
  JAIPUR,
  ok,
  pageOf,
  savedIds,
  type ApiReply,
} from "./hotels.test-utils";

/*
 * The API behind the search and the saved hotels in the tests: an account, the hotels it may find, and
 * what AMPM knows of its wedding. Synthetic data only (security.md); test-only, never bundled.
 */

export const PAVILION = hotelFixture();
/** A second hotel, in another place, that gave AMPM neither its stars nor its rooms. */
export const HAVELI = hotelFixture({
  id: "018f0000-0000-7000-8000-00000000cafe",
  slug: "amber-haveli-jaipur",
  name: "Amber Haveli",
  starCategory: null,
  destination: JAIPUR,
  description: null,
  totalRooms: null,
});
export const FORT = hotelFixture({
  id: "018f0000-0000-7000-8000-00000000f047",
  slug: "amber-fort-jaipur",
  name: "Amber Fort",
  destination: JAIPUR,
});

/** A subscriber: hotel discovery and the saved hotels. */
export const SUBSCRIBER: readonly EntitlementModule[] = ["hotel_discovery", "saved_hotels"];

/** The client's wedding, once they have told AMPM its dates. */
export const WEDDING: WeddingDetailsView = {
  brideName: "Ananya",
  groomName: "Rohan",
  preferredLocations: null,
  tentativeDateFrom: "2027-02-12",
  tentativeDateTo: "2027-02-14",
  contactPreference: null,
  confirmedAt: "2026-12-01T12:00:00.000Z",
};

export interface SearchApiOptions {
  readonly me?: MeResponse;
  /** Answers `GET /hotels` in place of the hotels, to fail or refuse the search. */
  readonly search?: ApiReply;
  readonly places?: readonly DestinationBrowseItem[];
  readonly wedding?: WeddingDetailsView;
  readonly enquiries?: readonly HotelEnquiryClientView[];
  readonly saved?: readonly SavedHotelView[];
}

/** `GET /hotels` with these hotels, narrowed by place as the API does, and what stands around a search. */
export function searchApi(hotels: readonly HotelView[], options: SearchApiOptions = {}) {
  const { me = clientMe(SUBSCRIBER), search, places = [], saved = [] } = options;
  const answers: Readonly<Record<string, (url: URL) => ApiReply | undefined>> = {
    "/me": () => ok(me),
    "/hotels": (url) => {
      const place = url.searchParams.get("destinationId");
      return search ?? ok(pageOf(hotels.filter((one) => !place || one.destination.id === place)));
    },
    "/hotels/destinations": () => ok({ items: places }),
    "/hotels/saved": () => ok(pageOf(saved)),
    "/hotels/saved/ids": () => ok(savedIds(saved.map(({ hotel }) => hotel.id))),
    "/crm/portal/wedding": () => (options.wedding ? ok(options.wedding) : undefined),
    "/consultancy/enquiries": () => (options.enquiries ? ok(pageOf(options.enquiries)) : undefined),
  };
  return fakeApi((method, url) => (method === "GET" ? answers[url.pathname]?.(url) : undefined));
}
