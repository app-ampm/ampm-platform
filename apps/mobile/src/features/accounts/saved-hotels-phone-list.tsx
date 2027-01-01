import { View } from "react-native";

import type { SavedHotelStaffView } from "@ampm/core";
import { Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { ClientPhoneRow, type PhoneFact } from "./client-phone-row";
import type { ClientSavedHotelsProps } from "./client-saved-hotels-table";
import {
  savedHotelDay,
  savedHotelNote,
  savedHotelPlace,
  savedHotelStatusChip,
  savedHotelSummary,
} from "./saved-hotels.format";
import { StatusMark } from "@/components/status-mark";

/** The hotel and where it is, the day, and what they wrote; how the hotel stands when they can no longer open it. */
function factsOf({ hotel, savedAt, note }: SavedHotelStaffView): readonly PhoneFact[] {
  const standing = savedHotelStatusChip(hotel);
  const words = savedHotelNote(note);
  return [
    {
      key: "hotel",
      label: "Hotel",
      value: (
        <>
          <Text className="text-sm">{`${hotel.name}, ${savedHotelPlace(hotel)}`}</Text>
          {standing ? <StatusMark {...standing} /> : null}
        </>
      ),
    },
    { key: "saved", label: "Saved", value: savedHotelDay(savedAt) },
    ...(words ? [{ key: "note", label: "What they wrote", value: words, isWide: true }] : []),
  ];
}

/**
 * Every client's saved hotels on a phone: who saved it, the hotel, the day, and what they wrote.
 *
 *   <SavedHotelsPhoneList items={saved.items} linkTo={linkTo} />
 */
export function SavedHotelsPhoneList({ items, linkTo }: ClientSavedHotelsProps) {
  return (
    <View testID="client-saved-hotels-rows">
      <RowList>
        {items.map((item) => (
          <ClientPhoneRow
            key={item.id}
            title={item.account.name}
            facts={factsOf(item)}
            link={linkTo(item.account.id)}
            label={savedHotelSummary(item, true)}
            testID={`saved-hotel-row-${item.id}`}
          />
        ))}
      </RowList>
    </View>
  );
}
