import { View } from "react-native";

import { formatNearDay, type HotelEnquiryEventClientView } from "@ampm/core";
import { Text, useLayoutAt } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { useIsChatClient } from "@/navigation/client-chat";

import { latestMessage } from "./enquiry.format";

/** The API names no author on an enquiry's events, so each is AMPM's. */
const AUTHOR = "AMPM";

const NOTHING_YET = "Anything you want to know about this hotel, or to tell us? We answer here.";

export interface EnquiryMessageProps {
  readonly events: readonly HotelEnquiryEventClientView[];
  /** What a reply is about; left out for staff previewing the client's view (D-236). */
  readonly enquiryId?: string | undefined;
}

/** AMPM's initial in a ring of gold. */
function AmpmMark() {
  return (
    <View
      aria-hidden
      className="h-11 w-11 items-center justify-center rounded-full border border-brand md:h-12 md:w-12"
    >
      <Text variant="quote" tone="accent" className="text-xl" maxFontSizeMultiplier={1.3}>
        A
      </Text>
    </View>
  );
}

/**
 * What AMPM last wrote about an enquiry, in its own voice, with the way to write back (AProposal). Before it has
 * written, only a client who can chat has something here to press.
 */
export function EnquiryMessage({ events, enquiryId }: EnquiryMessageProps) {
  const isDesk = useLayoutAt("lg");
  const canReply = useIsChatClient(enquiryId !== undefined) && enquiryId !== undefined;
  const event = latestMessage(events);
  if (!event && !canReply) return null;
  return (
    <View className="flex-row items-start gap-3.5 md:gap-5" testID="enquiry-message">
      <AmpmMark />
      <View className="min-w-0 flex-1 items-start gap-2.5">
        <Text variant="quote" className="text-xl md:text-2xl">
          {event?.summary ?? NOTHING_YET}
        </Text>
        <Text tone="muted" className="text-sm">
          {event ? `${AUTHOR}, ${formatNearDay(event.occurredAt, new Date())}` : AUTHOR}
        </Text>
        {canReply ? (
          <AskAmpmButton
            about={{ enquiryId }}
            look={isDesk ? "secondary" : "link"}
            label={event ? "Reply" : "Ask AMPM something"}
          />
        ) : null}
      </View>
    </View>
  );
}
