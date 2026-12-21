import { formatDay, type HotelInfoRequestDetail, type HotelInfoRequestEventView } from "@ampm/core";
import { Row, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { eventParts } from "./info-request-events.format";
import {
  expiryText,
  infoRequestKindLabel,
  isLinkExpired,
  proposedHotelText,
  requestChip,
} from "./info-requests.format";
import { RequestActions } from "./request-actions";
import { SectionsBar } from "./sections-bar";

/** The latest events a card lists; the full view carries up to twenty. */
const EVENTS_LISTED = 5;

/** Where it stands, first form or update, a test, then its number, how far it is and until when. */
function RequestTitle({ request }: { readonly request: HotelInfoRequestDetail }) {
  const proposed = proposedHotelText(request);
  return (
    <Stack gap={2.5}>
      <Row gap={2} align="center" wrap>
        <StatusChip {...requestChip(request)} testID="request-status" />
        <StatusChip label={infoRequestKindLabel(request.kind)} tone="info" />
        {request.isTest ? <StatusChip label="A test" tone="neutral" /> : null}
        <Text weight="semibold" tone="muted" className="text-md" testID="request-reference">
          {request.reference}
        </Text>
      </Row>
      <SectionsBar sectionsDone={request.sectionsDone} />
      {proposed ? (
        <Text weight="bold" testID="request-proposed-hotel">
          {proposed}
        </Text>
      ) : null}
      <Text
        tone={isLinkExpired(request) ? "alert" : "muted"}
        className="text-md"
        testID="request-expiry"
      >
        {expiryText(request)}
      </Text>
    </Stack>
  );
}

/** Who AMPM sent it to: the full view's alone. */
function recipientRow(request: HotelInfoRequestDetail): FactRow | null {
  if (!("recipientEmail" in request)) return null;
  const { recipientName, recipientEmail } = request;
  return {
    key: "recipient",
    label: "Goes to",
    value: recipientName ?? recipientEmail ?? "No one yet",
    detail: recipientName && recipientEmail ? recipientEmail : undefined,
  };
}

/** The link's own day and email, who it goes to, and the words that went with it. */
function requestRows(request: HotelInfoRequestDetail): readonly FactRow[] {
  const { linkIssuedAt, linkEmailedAt, displayLabel, staffNote, revokeReason } = request;
  const rows: readonly (FactRow | null)[] = [
    recipientRow(request),
    {
      key: "link",
      label: "Link made",
      value: formatDay(linkIssuedAt),
      detail: linkEmailedAt ? `Emailed ${formatDay(linkEmailedAt)}` : "Not emailed",
    },
    displayLabel ? { key: "label", label: "Called", value: displayLabel } : null,
    staffNote ? { key: "note", label: "Our note", value: staffNote } : null,
    revokeReason ? { key: "revoked", label: "Why stopped", value: revokeReason } : null,
  ];
  return rows.filter((row) => row !== null);
}

/** The latest events, newest first. */
function RequestEvents({ events }: { readonly events: readonly HotelInfoRequestEventView[] }) {
  if (events.length === 0) return null;
  return (
    <Stack gap={2}>
      <Text weight="semibold" tone="muted" className="text-md">
        What has happened
      </Text>
      <Stack gap={2} testID="request-events">
        {events.slice(0, EVENTS_LISTED).map((event) => {
          const { what, when } = eventParts(event);
          return (
            <Stack key={event.id} gap={0}>
              <Text weight="bold" className="text-md">
                {what}
              </Text>
              <Text tone="muted" className="text-md">
                {when}
              </Text>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}

export interface RequestCardProps {
  /** The request in the reader's model: the full view carries the recipient, the events and actions. */
  readonly request: HotelInfoRequestDetail;
  /** Offer the actions (`hotels.info_requests.update`); the summary model never has any. */
  readonly canUpdate: boolean;
}

/**
 * One hotel form (D-188 §7), for a Panel: where it stands, how many sections are done, until when its link
 * works, who it goes to, the link's day and email, the note and the latest events, then the actions a holder
 * of the update key may take. A reader of the summary (SM, PM) sees the facts alone: no recipient, no
 * events, no action.
 *
 *   <Panel title="Hotel form"><RequestCard request={detail.data} canUpdate={canUpdate} /></Panel>
 */
export function RequestCard({ request, canUpdate }: RequestCardProps) {
  const full = "events" in request ? request : null;
  return (
    <Stack gap={4} testID="request-card">
      <RequestTitle request={request} />
      <FactRows items={requestRows(request)} />
      {full ? <RequestEvents events={full.events} /> : null}
      {full && canUpdate ? <RequestActions request={full} /> : null}
    </Stack>
  );
}
