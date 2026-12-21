import { useState } from "react";

import { formatMoment, type HotelEnquiryStaffDetailView } from "@ampm/core";
import {
  Card,
  Icon,
  InternalPanel,
  Row,
  SegmentedControl,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";

import { eventLabel } from "../consultancy/consultancy.format";
import { ActivityComposer } from "./activity-composer";

type EnquiryEvent = HotelEnquiryStaffDetailView["events"][number];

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
  all: "Nothing yet. Hotel replies, notes and status changes appear here.",
  client: "Nothing the client sees yet.",
  internal: "Nothing kept to the team yet.",
};

/** The enquiry's activity: what the team may add, then everything that has happened, newest first. */
export function EnquiryActivity({ enquiry }: { readonly enquiry: HotelEnquiryStaffDetailView }) {
  return (
    <>
      <ActivityComposer enquiry={enquiry} />
      <Panel title="Activity" testID="enquiry-activity">
        <Thread events={enquiry.events} />
      </Panel>
    </>
  );
}

/**
 * The full thread, with a switch between what the client sees and what only the team does. The hotel's
 * own words are the team's, in the internal panel; what the client reads of them is an entry of its own.
 */
function Thread({ events }: { readonly events: readonly EnquiryEvent[] }) {
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const isWide = useLayoutAt("md");
  if (events.length === 0) return <Text tone="muted">{NOTHING_SHOWN.all}</Text>;
  const shown = events.filter((event) => passesFilter(event.internalOnly, filter));
  return (
    <Stack gap={3.5}>
      <SegmentedControl
        accessibilityLabel="Show activity"
        size="sm"
        options={FILTERS}
        value={filter}
        onChange={(value) => setFilter(isThreadFilter(value) ? value : "all")}
        fullWidth={!isWide}
      />
      <Stack gap={2.5}>
        {shown.length === 0 ? <Text tone="muted">{NOTHING_SHOWN[filter]}</Text> : null}
        {shown.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </Stack>
    </Stack>
  );
}

/** One entry: the team's own in the internal panel, one the client sees too on a plain card that says so. */
function EventCard({ event }: { readonly event: EnquiryEvent }) {
  if (event.internalOnly)
    return (
      <InternalPanel testID={`activity-${event.id}`}>
        <EventWords event={event} />
      </InternalPanel>
    );
  return (
    <Card
      tone="flat"
      padding="none"
      className="gap-2 rounded-lg px-4 py-3.5 md:px-5"
      testID={`activity-${event.id}`}
    >
      <Row gap={2} align="center">
        <Icon name="eye" size="sm" tone="muted" />
        <Text variant="label" tone="muted">
          The client sees this
        </Text>
      </Row>
      <EventWords event={event} />
    </Card>
  );
}

function EventWords({ event }: { readonly event: EnquiryEvent }) {
  return (
    <Stack gap={1}>
      <Text weight="extrabold" tone="primary">
        {eventLabel(event.eventType)}
      </Text>
      {event.summary ? <Text>{event.summary}</Text> : null}
      <Text weight="medium" tone="muted" className="text-sm">
        {formatMoment(event.occurredAt)}
      </Text>
    </Stack>
  );
}
