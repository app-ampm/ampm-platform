import type { HotelDuplicateLiveRequest } from "@ampm/core";
import { Icon, Row, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { infoRequestStatusLabel } from "./info-requests.format";
import { inviteHotelCopy, liveRequestsHeading, sharedPlace } from "./invite-hotel-copy";

/** One live invite: its reference and proposed name, then its place, status, and website when it has one. */
function LiveRequestRow({ request }: { readonly request: HotelDuplicateLiveRequest }) {
  const facts = [
    request.destinationName ?? inviteHotelCopy.noPlaceYet,
    infoRequestStatusLabel(request.status),
    request.isTest ? inviteHotelCopy.testRequest : null,
    request.proposedWebAddress,
  ].filter(Boolean);
  return (
    <Stack
      gap={1}
      className="border-t border-subtle py-3"
      testID={`duplicate-live-request-${request.requestId}`}
    >
      <Text weight="semibold" tone="primary">
        {`${request.proposedName}, ${request.reference}`}
      </Text>
      <Text tone="muted" className="text-sm">
        {facts.join(", ")}
      </Text>
    </Stack>
  );
}

export interface LiveRequestWarningProps {
  /** The live new-hotel requests of the same name, in the place chosen or naming none yet, oldest first. */
  readonly requests: readonly HotelDuplicateLiveRequest[];
}

/**
 * The warning that the hotel may be invited already (D-192): the live new-hotel requests with the name
 * typed, in the place chosen or naming none yet, or anywhere when none is chosen (D-281). It never blocks
 * the invite, as two hotels may share a name; nothing shows when there are none.
 *
 *   <LiveRequestWarning requests={hints.data.liveRequests} />
 */
export function LiveRequestWarning({ requests }: LiveRequestWarningProps) {
  if (requests.length === 0) return null;
  return (
    <Stack gap={3} testID="duplicate-live-requests">
      <Row gap={2.5} align="start">
        <Icon name="alert-circle" tone="accent" size="sm" className="mt-0.5" />
        <Text accessibilityLiveRegion="polite" className="min-w-0 flex-1 text-md">
          {liveRequestsHeading(requests.length, sharedPlace(requests))}
        </Text>
      </Row>
      <RowList>
        {requests.map((request) => (
          <LiveRequestRow key={request.requestId} request={request} />
        ))}
      </RowList>
      <Text tone="muted" className="text-sm">
        {inviteHotelCopy.liveRequestsNote}
      </Text>
    </Stack>
  );
}
