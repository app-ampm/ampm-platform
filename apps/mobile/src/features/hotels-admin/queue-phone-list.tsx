import type { VerificationQueueItem } from "@ampm/core";
import { View } from "react-native";

import { RowList } from "@/components/row-list";

import { HotelPhoneRow } from "./hotel-phone-row";
import { queueRowSummary, queueStanding, queueUnderName } from "./verification-queue.format";

export interface QueuePhoneListProps {
  readonly items: readonly VerificationQueueItem[];
  readonly onPress: (item: VerificationQueueItem) => void;
}

/**
 * What is to be checked, on a phone in the team's new look: a row for each thing at each hotel, with how old it is.
 *
 *   <QueuePhoneList items={queue.items} onPress={openRecord} />
 */
export function QueuePhoneList({ items, onPress }: QueuePhoneListProps) {
  return (
    <View testID="queue-rows">
      <RowList>
        {items.map((item, index) => (
          <HotelPhoneRow
            key={item.id}
            hotelId={item.hotelId}
            place={item.destinationName}
            name={item.hotelName}
            detail={queueUnderName(item)}
            standing={queueStanding(item, new Date())}
            isAlert={item.status === "stale"}
            press={{ onPress: () => onPress(item) }}
            label={queueRowSummary(item)}
            isFirst={index === 0}
            testID={`queue-row-${item.id}`}
          />
        ))}
      </RowList>
    </View>
  );
}
