import type {
  HotelCuisineOptionsView,
  HotelStaffDetail,
  MediaAssetView,
  MeResponse,
} from "@ampm/core";

import {
  destinationListItemFixture,
  HOTEL_ID,
  hotelCuisineOptionsFixture,
  hotelStaffDetailViewFixture,
  ok,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";

/*
 * Test helpers for the hotel profile editor: the routes the page calls, answering with synthetic
 * fixtures and keeping the bodies it sends. Imported by tests only.
 */

/** The bodies the editor sent: a create's and an update's. */
export interface CapturedSave {
  created?: unknown;
  updated?: unknown;
}

export interface ProfileEditorFetchOptions {
  /** The person whose grants decide the internal fields (D-171); no `/me` route when absent. */
  readonly me?: MeResponse | undefined;
  /** The cuisine choices the options route returns. */
  readonly cuisines?: HotelCuisineOptionsView | undefined;
  /** The hotel as it is saved, which the page reads before it shows the form. */
  readonly hotel?: HotelStaffDetail | undefined;
  /** The hotel's photos; no `/media` route when absent. */
  readonly photos?: readonly MediaAssetView[] | undefined;
}

/**
 * The editor's routes: the destinations (one, in India), the cuisine options, the hotel, create and
 * update.
 *
 *   const captured: CapturedSave = {};
 *   await renderWithApi(<HotelProfileScreen hotelId={HOTEL_ID} />, profileEditorFetch(captured));
 */
export function profileEditorFetch(
  captured: CapturedSave,
  {
    me,
    cuisines = hotelCuisineOptionsFixture(),
    hotel = hotelStaffDetailViewFixture(),
    photos,
  }: ProfileEditorFetchOptions = {},
): FetchFn {
  return routedFetch({
    ...(me ? { "/me": () => ok(me) } : {}),
    ...(photos ? { "/media": () => ok({ items: photos, nextCursor: null }) } : {}),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/hotels-admin/cuisine-options": () => ok(cuisines),
    "/hotels-admin/hotels": (init) => {
      captured.created = JSON.parse(String(init?.body));
      return ok(hotelStaffDetailViewFixture());
    },
    [`/hotels-admin/hotels/${HOTEL_ID}`]: (init) => {
      if (init?.method === "PATCH") captured.updated = JSON.parse(String(init.body));
      return ok(hotel);
    },
  });
}
