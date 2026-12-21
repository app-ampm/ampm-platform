import { useStaffHotel } from "@ampm/api-client";
import type { HotelEnquiryStaffView } from "@ampm/core";
import { PhotoPlaceholder, sceneFor } from "@ampm/ui";

import { MediaImage } from "@/components/media-image";

import { useHotelPhoto } from "./use-hotel-photo";

/** Where the drawing is held as it is cropped: a little above its middle, on the towers. */
const EYE_LINE = { left: "50%", top: "42%" } as const;

/**
 * The hotel behind the head of an enquiry: its own first photo, else the drawing of its place. It fills
 * the frame it stands in, behind what is laid over it.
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
  const place = useStaffHotel(hotelId).data?.destination.name ?? null;
  // Behind the back button and the chip, which stand over it.
  const fill = "absolute inset-0 h-full w-full";
  if (photo)
    return <MediaImage uri={photo} alt={hotelName ?? "The hotel"} radius="none" className={fill} />;
  return <PhotoPlaceholder scene={sceneFor(place, hotelId)} position={EYE_LINE} className={fill} />;
}
