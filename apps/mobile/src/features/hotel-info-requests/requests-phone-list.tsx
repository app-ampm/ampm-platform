import { View } from "react-native";

import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Text, type PressTarget } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { HotelPhoneRow } from "../hotels-admin/hotel-phone-row";
import {
  infoRequestHotelName,
  isLinkExpired,
  requestRowSummary,
  requestStanding,
  requestUnderName,
  sectionsText,
} from "./info-requests.format";

export interface RequestsPhoneListProps {
  readonly requests: readonly HotelInfoRequestSummaryView[];
  /** What a row does: it opens a page, or acts here. */
  readonly pressOf: (request: HotelInfoRequestSummaryView) => PressTarget;
}

/** How many of the form's sections the hotel has done, beside its row. */
function Sections({ request }: { readonly request: HotelInfoRequestSummaryView }) {
  return (
    <View className="shrink-0 items-end">
      <Text weight="bold" className="text-sm tabular-nums">
        {sectionsText(request)}
      </Text>
      <Text tone="muted" className="text-sm">
        sections
      </Text>
    </View>
  );
}

/**
 * The hotel forms on a phone in the team's new look: a row for each, with where it stands and how much is done.
 *
 *   <RequestsPhoneList requests={requests.items} pressOf={pressOf} />
 */
export function RequestsPhoneList({ requests, pressOf }: RequestsPhoneListProps) {
  return (
    <View testID="requests-rows">
      <RowList>
        {requests.map((request, index) => (
          <HotelPhoneRow
            key={request.id}
            hotelId={request.hotelId ?? request.id}
            place={request.destinationName}
            name={infoRequestHotelName(request)}
            detail={requestUnderName(request)}
            standing={requestStanding(request, new Date())}
            isAlert={isLinkExpired(request)}
            trailing={<Sections request={request} />}
            press={pressOf(request)}
            label={requestRowSummary(request)}
            isFirst={index === 0}
            testID={`request-row-${request.id}`}
          />
        ))}
      </RowList>
    </View>
  );
}
