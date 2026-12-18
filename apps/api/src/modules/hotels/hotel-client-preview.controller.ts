import { Controller, Get } from "@nestjs/common";
import { uuid, type HotelClientPreview } from "@ampm/core";
import { z } from "zod";

import { ZodParams } from "../../common/zod.js";
import { RequirePermission } from "../../policy/decorators.js";
import { HotelClientPreviewService } from "./hotel-client-preview.service.js";

const hotelParam = z.object({ hotelId: uuid });
type HotelParam = z.infer<typeof hotelParam>;

/**
 * Staff "Preview as client" on a hotel (D-236). Read by anyone who reads the hotel's client fields,
 * since the preview holds nothing beyond them.
 */
@Controller("hotels-admin")
export class HotelClientPreviewController {
  constructor(private readonly previews: HotelClientPreviewService) {}

  @Get("hotels/:hotelId/client-preview")
  @RequirePermission("hotels.hotel_profiles_client_fields.read")
  preview(@ZodParams(hotelParam) params: HotelParam): Promise<HotelClientPreview> {
    return this.previews.preview(params.hotelId);
  }
}
