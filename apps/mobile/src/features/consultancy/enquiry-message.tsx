import { View } from "react-native";

import { formatShortDay, type HotelEnquiryEventClientView } from "@ampm/core";
import { Avatar, Card, Row, Text } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { latestMessage } from "./enquiry.format";

/** The API names no author on an enquiry's events, so each is AMPM's. */
const AUTHOR = "AMPM";

export interface EnquiryMessageProps {
  readonly enquiryId: string;
  readonly events: readonly HotelEnquiryEventClientView[];
}

const writtenOn = (event: HotelEnquiryEventClientView): string =>
  `${AUTHOR}, ${formatShortDay(event.occurredAt, new Date())}`;

/** What AMPM last wrote about it, on a phone (App-Enquiry). Nothing until there is something to read. */
export function EnquiryBubble({ events }: Pick<EnquiryMessageProps, "events">) {
  const event = latestMessage(events);
  if (!event?.summary) return null;
  return (
    <Row gap={2.5} align="start" testID="enquiry-message">
      <Avatar name={AUTHOR} size="sm" tone="highlight" />
      <View className="flex-1 gap-1.5 rounded-lg rounded-tl-sm bg-surface-elevated px-3.5 py-3">
        <Text className="text-md">{event.summary}</Text>
        <Text tone="muted" className="text-xs">
          {writtenOn(event)}
        </Text>
      </View>
    </Row>
  );
}

/** The same at a desk (Portal-Enquiry), with the way to ask something back. */
export function EnquiryMessageCard({ enquiryId, events }: EnquiryMessageProps) {
  const event = latestMessage(events);
  return (
    <Card className="gap-3.5 rounded-3xl md:px-7 md:py-5.5" testID="enquiry-message">
      <Row gap={3.5} align="start">
        <Avatar name={AUTHOR} size="lg" tone="highlight" />
        <View className="min-w-0 flex-1 gap-0.5">
          <Text weight="semibold" className="text-lg">
            {event?.summary ??
              "Anything you want to know about this hotel, or to tell us? We answer here."}
          </Text>
          <Text tone="muted" className="text-md">
            {event ? writtenOn(event) : AUTHOR}
          </Text>
        </View>
      </Row>
      <AskAmpmButton about={{ enquiryId }} label="Ask AMPM something" className="ml-16" />
    </Card>
  );
}
