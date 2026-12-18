import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import { DETAIL_HOTEL_SELECT, type HotelDetailRow } from "./hotels.repository.js";

/** The client detail's own columns, plus the status the preview's banner reads. */
const PREVIEW_SELECT = { ...DETAIL_HOTEL_SELECT, status: true } as const;

export type HotelPreviewRow = HotelDetailRow & { readonly status: "draft" | "active" | "inactive" };

/**
 * The client hotel detail for staff "Preview as client" (D-236): the same select the client page reads,
 * so nothing more reaches the preview than reaches a client, but for a hotel in any status; the client
 * path's reach filter (active only) is what the preview exists to look past.
 */
@Injectable()
export class HotelClientPreviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  findDetail(hotelId: string): Promise<HotelPreviewRow | null> {
    return this.prisma.hotel.findFirst({
      where: { id: hotelId, deletedAt: null },
      select: PREVIEW_SELECT,
    });
  }
}
