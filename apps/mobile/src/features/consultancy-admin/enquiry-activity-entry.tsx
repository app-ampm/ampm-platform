import { View } from "react-native";

import { capitalised, formatMoment, type HotelEnquiryStaffDetailView } from "@ampm/core";
import { Icon, InternalPanel, MessageBubble, Text } from "@ampm/ui";

import { eventLabel } from "../consultancy/consultancy.format";

type EnquiryEvent = HotelEnquiryStaffDetailView["events"][number];

interface EntryProps {
  readonly event: EnquiryEvent;
  /** What the client is called: "Ananya", or "the client". */
  readonly callName: string;
}

/** Words the team wrote for the client to read: on brown, as what it sends anywhere else. */
const WORDS_FOR_CLIENT: readonly string[] = ["hotel_response", "client_update"];

/** What the lock says over words kept to the team, by what they are: "What the hotel told us. Ishika never sees this". */
function teamLabel(eventType: string, callName: string): string {
  const what =
    eventType === "hotel_response"
      ? "What the hotel told us"
      : eventType === "negotiation_note"
        ? "A note for the team"
        : eventLabel(eventType);
  return `${what}. ${capitalised(callName)} never sees this`;
}

/** Words for the team, behind the lock: the hotel's own, or a note. */
function TeamWords({ event, callName }: EntryProps) {
  return (
    <InternalPanel
      label={teamLabel(event.eventType, callName)}
      testID={`activity-${event.id}`}
      className="rounded-md md:px-7 md:py-6"
    >
      <Text tone="primary" className="text-md">
        {event.summary}
      </Text>
      <Text tone="muted" className="text-xs">
        {formatMoment(event.occurredAt)}
      </Text>
    </InternalPanel>
  );
}

/** Something that happened rather than something said: one quiet line, with who can see it. */
function WhatHappened({ event, callName }: EntryProps) {
  const { internalOnly, eventType, summary } = event;
  const seen = internalOnly
    ? `${capitalised(callName)} never sees this`
    : `${capitalised(callName)} sees this`;
  return (
    <View className="flex-row gap-3 px-1 py-1.5" testID={`activity-${event.id}`}>
      <Icon name={internalOnly ? "lock" : "eye"} size="sm" tone="muted" className="mt-0.5" />
      <View className="min-w-0 flex-1">
        <Text tone="primary" className="text-md">
          {summary ?? eventLabel(eventType)}
        </Text>
        <Text tone="muted" className="text-xs">
          {[summary ? eventLabel(eventType) : null, formatMoment(event.occurredAt), seen]
            .filter(Boolean)
            .join(", ")}
        </Text>
      </View>
    </View>
  );
}

/**
 * One entry of what has been said (ARequestTeam): the team's own words behind the lock, words for the client on brown
 * with their name under them, and what merely happened as a line. What the client reads and what they never see can't be
 * taken for each other.
 */
export function ActivityEntry({ event, callName }: EntryProps) {
  if (!event.summary) return <WhatHappened event={event} callName={callName} />;
  if (event.internalOnly) return <TeamWords event={event} callName={callName} />;
  if (!WORDS_FOR_CLIENT.includes(event.eventType))
    return <WhatHappened event={event} callName={callName} />;
  return (
    <MessageBubble
      mine
      body={event.summary}
      meta={`To ${callName}, ${formatMoment(event.occurredAt)}`}
      spokenSender={`AMPM to ${callName}`}
      testID={`activity-${event.id}`}
    />
  );
}

export interface ClientWordsProps {
  readonly enquiry: Pick<HotelEnquiryStaffDetailView, "notesClient" | "submittedAt" | "createdAt">;
  readonly callName: string;
}

/** What the client asked, in their own words, with who asked and when: it is what they wrote, so never behind the lock. */
export function ClientWords({ enquiry, callName }: ClientWordsProps) {
  const from = capitalised(callName);
  const sent = formatMoment(enquiry.submittedAt ?? enquiry.createdAt);
  if (!enquiry.notesClient)
    return (
      <Text tone="muted" className="px-1 text-md" testID="enquiry-client-note">
        {`${from} asked on ${sent}, and left no note with it.`}
      </Text>
    );
  return (
    <MessageBubble
      mine={false}
      body={enquiry.notesClient}
      meta={`${from}, ${sent}`}
      spokenSender={`${from} said`}
      testID="enquiry-client-note"
    />
  );
}
