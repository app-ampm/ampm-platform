import type { ReactNode } from "react";

import { formatDay, type HotelInfoRequestDetail, type HotelInfoRequestEventView } from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { StatusMark } from "@/components/status-mark";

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
function RequestStanding({ request }: { readonly request: HotelInfoRequestDetail }) {
  const proposed = proposedHotelText(request);
  const kind = infoRequestKindLabel(request.kind);
  return (
    <Stack gap={2.5}>
      <Row gap={2.5} align="center" wrap>
        <StatusMark {...requestChip(request)} testID="request-status" />
        <Text tone="muted" className="text-sm">
          {request.isTest ? `${kind}, a test` : kind}
        </Text>
        <Text tone="muted" className="text-sm tabular-nums" testID="request-reference">
          {request.reference}
        </Text>
      </Row>
      <SectionsBar sectionsDone={request.sectionsDone} />
      {proposed ? (
        <Text className="text-md" testID="request-proposed-hotel">
          {proposed}
        </Text>
      ) : null}
      <Text
        tone={isLinkExpired(request) ? "accent" : "body"}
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

/** The latest events, newest first, each under its day. */
function RequestEvents({ events }: { readonly events: readonly HotelInfoRequestEventView[] }) {
  if (events.length === 0) return null;
  return (
    <Stack gap={2.5}>
      <Text variant="subheading" aria-level={3}>
        What has happened
      </Text>
      <FactRows
        isStacked
        items={events.slice(0, EVENTS_LISTED).map((event) => {
          const { what, when } = eventParts(event);
          return { key: event.id, label: when, value: what };
        })}
        testID="request-events"
      />
    </Stack>
  );
}

export interface RequestCardProps {
  /** The request in the reader's model: the full view carries the recipient, the events and actions. */
  readonly request: HotelInfoRequestDetail;
  /** Offer the actions (`hotels.info_requests.update`); the summary model never has any. */
  readonly canUpdate: boolean;
  /** The ways on from it: "Read it", "Open the hotel". */
  readonly lead?: ReactNode;
  /** Its own first action is what the page's ivory card is there for: its dark button. */
  readonly isActionLead?: boolean | undefined;
}

/**
 * One hotel form (D-188 §7), for a Panel: where it stands, how many sections are done, until when its link
 * works, who it goes to, the link's day and email and the note; then the actions a holder of the update key may
 * take, and the latest events. A reader of the summary (SM, PM) sees the facts alone: no recipient, no
 * events, no action.
 *
 *   <Panel title="Hotel form"><RequestCard request={detail.data} canUpdate={canUpdate} /></Panel>
 */
export function RequestCard({ request, canUpdate, lead, isActionLead }: RequestCardProps) {
  const full = "events" in request ? request : null;
  const actions =
    full && canUpdate ? <RequestActions request={full} isLead={isActionLead} /> : null;
  return (
    <Stack gap={5} testID="request-card">
      <RequestStanding request={request} />
      <FactRows isNarrow items={requestRows(request)} />
      {lead || actions ? (
        <Stack gap={2.5}>
          {isActionLead ? null : lead}
          {actions}
          {isActionLead ? lead : null}
        </Stack>
      ) : null}
      {full ? <RequestEvents events={full.events} /> : null}
    </Stack>
  );
}
