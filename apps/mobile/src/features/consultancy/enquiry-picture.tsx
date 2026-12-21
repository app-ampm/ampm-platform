import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { Skeleton, Text } from "@ampm/ui";

import { HotelPicture } from "../hotels/hotel-picture";
import type { EnquiryHotel } from "./use-enquiry-hotel";

export interface EnquiryPictureProps extends EnquiryHotel {
  /** "12–14 Feb, 300 guests, 80 rooms". */
  readonly line: string;
}

function PictureOf({ hotel }: { readonly hotel: HotelDetailView | undefined }) {
  // Behind the plate, which stands at its foot.
  if (!hotel) return <Skeleton className="absolute inset-0" />;
  return <HotelPicture hotel={hotel} className="absolute inset-0" />;
}

/** The hotel at the head of an enquiry at a desk: its picture, with its name and the stay on a plate. */
export function EnquiryPicture({ hotel, name, line }: EnquiryPictureProps) {
  return (
    <View className="h-80 justify-end overflow-hidden rounded-3xl p-6">
      <PictureOf hotel={hotel} />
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
