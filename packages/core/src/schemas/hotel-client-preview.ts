import { z } from "zod";

import { hotelDetailView } from "./hotel-detail-client";
import { hotelStatus } from "./hotels-admin";

/**
 * Staff "Preview as client" on a hotel (TW-21, D-236): the hotel page exactly as a paying client's
 * serializer builds it (the client gallery, the client-visible rates and references, nothing internal),
 * for a hotel in any status. `visibleToClients` is false for a draft or inactive hotel, which no client
 * can open yet, so the screen says so above the page.
 */
export const hotelClientPreview = z
  .object({
    hotel: hotelDetailView,
    status: hotelStatus,
    visibleToClients: z.boolean(),
  })
  .strict();
export type HotelClientPreview = z.infer<typeof hotelClientPreview>;
