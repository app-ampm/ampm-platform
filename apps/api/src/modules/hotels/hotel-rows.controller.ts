import { Controller, HttpCode, Patch, Post } from "@nestjs/common";
import {
  mediaSubjectUpdateRequest,
  uuid,
  type HotelRowRetired,
  type MediaAssetView,
  type MediaSubjectUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import { type Principal, staffId } from "../../policy/principal.types.js";
import { HotelRowRetireService } from "./hotel-row-retire.service.js";

const roomParam = z.object({ hotelId: uuid, roomId: uuid });
type RoomParam = z.infer<typeof roomParam>;
const venueParam = z.object({ hotelId: uuid, venueId: uuid });
type VenueParam = z.infer<typeof venueParam>;
const mediaParam = z.object({ hotelId: uuid, mediaId: uuid });
type MediaParam = z.infer<typeof mediaParam>;

/**
 * A hotel's rows after a form merge (D-200; plan §4.6 Rows): Retire a room or venue the hotel no longer
 * offers (`hotels.room_categories_venues.delete`, refused while live rate cards price it), and name the
 * purpose and row of a hotel photo (`hotels.hotel_media_rights_status.update`). Both self-audit in their
 * transaction.
 */
@Controller("hotels-admin")
export class HotelRowsController {
  constructor(private readonly rows: HotelRowRetireService) {}

  @Post("hotels/:hotelId/rooms/:roomId/retire")
  @RequirePermission("hotels.room_categories_venues.delete")
  @HttpCode(200)
  @SelfAudited()
  retireRoom(
    @ZodParams(roomParam) params: RoomParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelRowRetired> {
    return this.rows.retire("room", params.hotelId, params.roomId, staffId(principal));
  }

  @Post("hotels/:hotelId/venues/:venueId/retire")
  @RequirePermission("hotels.room_categories_venues.delete")
  @HttpCode(200)
  @SelfAudited()
  retireVenue(
    @ZodParams(venueParam) params: VenueParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelRowRetired> {
    return this.rows.retire("venue", params.hotelId, params.venueId, staffId(principal));
  }

  @Patch("hotels/:hotelId/media/:mediaId/subject")
  @RequirePermission("hotels.hotel_media_rights_status.update")
  @SelfAudited()
  setPhotoSubject(
    @ZodParams(mediaParam) params: MediaParam,
    @ZodBody(mediaSubjectUpdateRequest) body: MediaSubjectUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<MediaAssetView> {
    return this.rows.setPhotoSubject(params.hotelId, params.mediaId, body, staffId(principal));
  }
}
