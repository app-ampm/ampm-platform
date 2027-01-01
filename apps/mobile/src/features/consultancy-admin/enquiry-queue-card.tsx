import { View } from "react-native";

import type { HotelEnquiryStaffView } from "@ampm/core";
import { Card, Row, Text, type PageLink } from "@ampm/ui";

import { enquiryClientTitle, holderBadge } from "./consultancy-admin.format";
import { enquirySignal, queueCardLabel, stayLine } from "./enquiry-signal";

export interface EnquiryQueueCardProps extends PageLink {
  readonly enquiry: HotelEnquiryStaffView;
  readonly now: number;
}

/**
 * One request in the queue (ARequestQueue): who asked, for which hotel and when, then where it stands and who holds it.
 * Ivory is what waits for AMPM, so more than one of these may be: the page says so over them, and the last line of each
 * says what it waits for.
 *
 *   <EnquiryQueueCard enquiry={enquiry} now={Date.now()} {...linkTo(enquiry.id)} />
 */
export function EnquiryQueueCard({ enquiry, now, ...link }: EnquiryQueueCardProps) {
  const { text, isOurs } = enquirySignal(enquiry, now);
  return (
    <Card
      tone={isOurs ? "ivory" : "night"}
      padding="none"
      {...link}
      accessibilityLabel={queueCardLabel(enquiry, now)}
      className="rounded-md px-4.5 py-4 md:rounded-md"
      testID={`enquiry-card-${enquiry.id}`}
    >
      <Text weight="bold" tone="primary" numberOfLines={2} className="text-md">
        {enquiryClientTitle(enquiry)}
      </Text>
      <Text tone="primary" numberOfLines={2} className="text-sm">
        {enquiry.hotelName ?? "Hotel enquiry"}
      </Text>
      <Text tone={isOurs ? "muted" : "body"} className="text-sm">
        {stayLine(enquiry)}
      </Text>
      <Row gap={2} justify="between" align="end" wrap>
        <View className="min-w-0 shrink">
          <Text weight="semibold" tone={isOurs ? "primary" : "muted"} className="text-sm">
            {text}
          </Text>
        </View>
        <Text tone="muted" className="text-xs" testID="enquiry-card-holder">
          {holderBadge(enquiry).label}
        </Text>
      </Row>
    </Card>
  );
}
