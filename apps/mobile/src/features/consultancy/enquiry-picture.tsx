import { View } from "react-native";

import { Text } from "@ampm/ui";

import { HotelPicture } from "../hotels/hotel-picture";
import { HotelStandIn } from "./hotel-stand-in";
import type { EnquiryHotel } from "./use-enquiry-hotel";

export interface EnquiryPictureProps extends EnquiryHotel {
  /** "12 to 14 Feb, 300 guests, 80 rooms". */
  readonly line: string;
}

function PictureOf({ hotel, isReading }: Pick<EnquiryHotel, "hotel" | "isReading">) {
  // Behind the plate, which stands at its foot.
  const place = "absolute inset-0";
  if (!hotel) return <HotelStandIn isReading={isReading} className={place} />;
  return <HotelPicture hotel={hotel} className={place} />;
}

/** The hotel at the head of an enquiry at a desk: its picture, with its name and the stay on a plate. */
export function EnquiryPicture({ hotel, isReading, name, line }: EnquiryPictureProps) {
  return (
    <View className="h-80 justify-end overflow-hidden rounded-3xl p-6">
      <PictureOf hotel={hotel} isReading={isReading} />
      <View className="max-w-full self-start rounded-bar bg-surface px-6 pb-3.5 pt-3">
        <Text
          variant="title"
          accessibilityRole="header"
          className="text-3xl lg:text-4xl xl:text-5xl"
        >
          {name}
        </Text>
        <Text weight="semibold">{line}</Text>
      </View>
    </View>
  );
}
