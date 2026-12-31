import { View } from "react-native";

import type { HotelCompareItem, HotelEnquiryClientView } from "@ampm/core";
import { Button, Icon, Link, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { isWaitingOnClient } from "../portal/next-step";
import { savedStatus } from "../portal/saved-status.format";

export interface CompareActionProps {
  readonly item: Pick<HotelCompareItem, "id" | "name">;
  /** The client's latest enquiry to this hotel, if there is one. */
  readonly enquiry: HotelEnquiryClientView | undefined;
  /** In a narrow column. */
  readonly isShort: boolean;
}

/** Whether a hotel has been asked and the answer still stands: one whose enquiry is over may be asked again. */
export const isAsked = (enquiry: HotelEnquiryClientView | undefined): boolean =>
  enquiry !== undefined && enquiry.status !== "closed";

/** What came of asking a hotel, in gold with the way to it, or the button that asks (ACompare). */
export function CompareAction({ item, enquiry, isShort }: CompareActionProps) {
  const link = usePageLink();
  const testID = `compare-action-${item.id}`;
  if (!enquiry || !isAsked(enquiry))
    return (
      <Button
        variant="secondary"
        accessibilityLabel={`Ask about these dates, ${item.name}`}
        {...link(`/portal/requests/new?hotelId=${item.id}`)}
        className="self-start"
        testID={testID}
      >
        {isShort ? "Ask" : "Ask about these dates"}
      </Button>
    );
  const words = isWaitingOnClient(enquiry) ? "See the proposal" : "See your enquiry";
  return (
    <View>
      <View className="flex-row gap-2.5">
        <Icon name="message" size="sm" tone="accent" className="mt-0.5" />
        <Text variant="bodySmall" tone="accent" className="shrink">
          {savedStatus(enquiry, new Date()).line}
        </Text>
      </View>
      <Link
        href={`/portal/requests/${enquiry.id}`}
        variant="standalone"
        accessibilityLabel={`${words}, ${item.name}`}
        testID={testID}
      >
        {words}
      </Link>
    </View>
  );
}
