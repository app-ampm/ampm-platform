import { PhotoPlaceholder, sceneFor, Skeleton } from "@ampm/ui";

import type { EnquiryHotel } from "./use-enquiry-hotel";

export interface HotelStandInProps extends Pick<EnquiryHotel, "isReading"> {
  /** Size and corners, the picture's own: `h-16 w-14 rounded`. */
  readonly className: string;
}

/**
 * Where an enquiry's hotel has no picture to show: a loading block while the hotel is on its way, and a drawing once
 * it is known not to come, as for a client whose plan has ended (D-310). The drawing is of nowhere in particular,
 * since nothing here says which place the hotel is in.
 *
 *   {hotel ? <HotelPhoto hotel={hotel} className={size} /> : <HotelStandIn isReading={isReading} className={size} />}
 */
export function HotelStandIn({ isReading, className }: HotelStandInProps) {
  if (isReading) return <Skeleton className={className} testID="enquiry-picture-loading" />;
  return <PhotoPlaceholder scene={sceneFor(null)} className={className} />;
}
