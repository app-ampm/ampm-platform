import { Injectable } from "@nestjs/common";
import { errors, type HotelClientPreview } from "@ampm/core";

import { MediaService } from "../media/media.service.js";
import { HotelClientPreviewRepository } from "./hotel-client-preview.repository.js";
import { HotelReferencesService } from "./hotel-references.service.js";
import { toHotelDetailView } from "./hotels.view.js";

/**
 * Staff "Preview as client" on a hotel (TW-21, D-236). The page is built by the client detail's own
 * serializer from the client's own reads: the gallery and videos at the paying-client audience (never
 * the demo one), the consented client-visible references, and only verified or stale rate cards' client
 * items. So the preview can show nothing a client would not see; it differs only in reaching a draft or
 * inactive hotel, which `visibleToClients` reports.
 */
@Injectable()
export class HotelClientPreviewService {
  constructor(
    private readonly hotels: HotelClientPreviewRepository,
    private readonly media: MediaService,
    private readonly references: HotelReferencesService,
  ) {}

  async preview(hotelId: string): Promise<HotelClientPreview> {
    const hotel = await this.hotels.findDetail(hotelId);
    if (!hotel) throw errors.notFound("No such hotel");
    const [gallery, videos, references] = await Promise.all([
      this.media.clientGallery("hotel", hotelId, "client"),
      this.media.clientVideos("hotel", hotelId, "client"),
      this.references.clientReferences(hotelId),
    ]);
    return {
      hotel: toHotelDetailView(hotel, gallery, videos, references),
      status: hotel.status,
      visibleToClients: hotel.status === "active",
    };
  }
}
