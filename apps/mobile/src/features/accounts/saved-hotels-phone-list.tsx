import { View } from "react-native";

import type { SavedHotelStaffView } from "@ampm/core";

import { RowList } from "@/components/row-list";

import { HotelPhoneRow } from "../hotels-admin/hotel-phone-row";
import type { ClientSavedHotelsTableProps } from "./client-saved-hotels-table";
import {
  savedHotelDay,
  savedHotelNote,
  savedHotelPlace,
  savedHotelStatusChip,
  savedHotelSummary,
} from "./saved-hotels.format";

/** Under the client's name: the hotel, where it is, and that they can no longer open it. */
function hotelLine({ hotel }: SavedHotelStaffView): string {
  const standing = savedHotelStatusChip(hotel)?.label.toLowerCase();
  return [hotel.name, savedHotelPlace(hotel), standing].filter(Boolean).join(", ");
}

/**
 * Every client's saved hotels on a phone, in the team's new look: who saved it, the hotel, the day, and what
 * they wrote.
 *
 *   <SavedHotelsPhoneList items={saved.items} linkTo={linkTo} />
 */
export function SavedHotelsPhoneList({ items, linkTo }: ClientSavedHotelsTableProps) {
  return (
    <View testID="client-saved-hotels-rows">
      <RowList>
        {items.map((item, index) => (
          <HotelPhoneRow
            key={item.id}
            hotelId={item.hotel.id}
            place={item.hotel.destinationName}
            name={item.account.name}
            detail={hotelLine(item)}
            standing={[savedHotelDay(item.savedAt), savedHotelNote(item.note)]
              .filter(Boolean)
              .join(", ")}
            press={linkTo(item.account.id)}
            label={savedHotelSummary(item, true)}
            isFirst={index === 0}
            testID={`saved-hotel-row-${item.id}`}
          />
        ))}
      </RowList>
    </View>
  );
}
