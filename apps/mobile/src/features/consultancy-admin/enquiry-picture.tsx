import type { HotelEnquiryStaffView } from "@ampm/core";
import { PhotoPanel } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { useHotelPhoto } from "./use-hotel-photo";

/**
 * The hotel behind the head of an enquiry: its own first photo, else a plain panel with its name. It
 * fills the frame it stands in, behind what is laid over it.
 *
 *   <EnquiryPicture enquiry={enquiry} />
 */
export function EnquiryPicture({
  enquiry,
}: {
  readonly enquiry: Pick<HotelEnquiryStaffView, "hotelId" | "hotelName">;
}) {
  const { hotelId, hotelName } = enquiry;
  const photo = useHotelPhoto(hotelId);
  // Behind the back button and the chip, which stand over it.
  const fill = "absolute inset-0 h-full w-full";
  if (photo)
    return <MediaImage uri={photo} alt={hotelName ?? "The hotel"} radius="none" className={fill} />;
  return <PhotoPanel name={hotelName ?? undefined} className={fill} />;
}
