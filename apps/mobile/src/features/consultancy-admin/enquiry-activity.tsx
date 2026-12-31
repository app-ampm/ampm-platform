import { useState } from "react";

import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Section, SegmentedControl, Stack, Text } from "@ampm/ui";

import { ActivityEntry, ClientWords } from "./enquiry-activity-entry";
import { useEnquiryClient } from "./use-enquiry-client";

/** Which side of the thread is shown: everything, what the client sees too, or what only the team does. */
type ThreadFilter = "all" | "client" | "internal";

const FILTERS: ReadonlyArray<{ readonly value: ThreadFilter; readonly label: string }> = [
  { value: "all", label: "All" },
  { value: "client", label: "Client sees" },
  { value: "internal", label: "Team only" },
];

function isThreadFilter(value: string): value is ThreadFilter {
  return FILTERS.some((filter) => filter.value === value);
}

/** Whether an entry the client does (or does not) see passes the switch. */
function passesFilter(internalOnly: boolean, filter: ThreadFilter): boolean {
  if (filter === "all") return true;
  return internalOnly === (filter === "internal");
}

const NOTHING_SHOWN: Record<ThreadFilter, string> = {
  all: "Nothing more yet. Hotel replies, notes and status changes appear here.",
  client: "Nothing more the client sees yet.",
  internal: "Nothing kept to the team yet.",
};

type Events = HotelEnquiryStaffDetailView["events"];

/** Its sending is not an entry of its own: the client's words are, at the foot of the thread. */
const isSaid = ({ eventType, summary }: Events[number]): boolean =>
  eventType !== "submitted" || summary !== null;

/**
 * Everything that has been said and done on a request (ARequestTeam's "What’s been said"), newest first and what the
 * client asked at its foot, with a switch between what the client sees and what only the team does.
 *
 *   <EnquiryActivity enquiry={enquiry} />
 */
export function EnquiryActivity({ enquiry }: { readonly enquiry: HotelEnquiryStaffDetailView }) {
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const { callName } = useEnquiryClient(enquiry);
  const said = enquiry.events.filter(isSaid);
  const shown = said.filter((event) => passesFilter(event.internalOnly, filter));
  return (
    <Section
      title="What’s been said"
      trailing={
        said.length > 0 ? (
          <SegmentedControl
            accessibilityLabel="Show activity"
            size="sm"
            options={FILTERS}
            value={filter}
            onChange={(value) => setFilter(isThreadFilter(value) ? value : "all")}
          />
        ) : null
      }
      testID="enquiry-activity"
    >
      <Stack gap={3}>
        {shown.length === 0 ? <Text tone="muted">{NOTHING_SHOWN[filter]}</Text> : null}
        {shown.map((event) => (
          <ActivityEntry key={event.id} event={event} callName={callName} />
        ))}
        {filter === "internal" ? null : <ClientWords enquiry={enquiry} callName={callName} />}
      </Stack>
    </Section>
  );
}
