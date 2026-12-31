import { useHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { infoRequestHotelName } from "./info-requests.format";
import { RequestCard } from "./request-card";
import { hasEndedWithHotel, isToRead } from "./requests-list.format";
import { hasSubmission } from "./review-moves";

export interface RequestSidePanelProps {
  /** The list's own row, which stands in while the form's full model loads. */
  readonly request: HotelInfoRequestSummaryView;
  readonly canUpdate: boolean;
}

/** The ways on from the form: to what the hotel sent back, and to the hotel's own page. */
function WaysOn({
  request,
  isIvory,
}: {
  readonly request: HotelInfoRequestSummaryView;
  readonly isIvory: boolean;
}) {
  const link = usePageLink();
  const { id: requestId, hotelId } = request;
  const isRead = hasSubmission(request.status);
  if (!isRead && hotelId === null) return null;
  return (
    <Stack gap={2.5}>
      {isRead ? (
        <Button
          variant={isIvory ? "primary" : "secondary"}
          size={isIvory ? "lg" : "md"}
          fullWidth
          {...link({ pathname: "/hotels-admin/requests/[requestId]", params: { requestId } })}
          testID="request-side-read"
        >
          Read it
        </Button>
      ) : null}
      {hotelId ? (
        <Button
          variant="secondary"
          fullWidth
          {...link({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } })}
          testID="request-side-hotel"
        >
          Open the hotel
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * The chosen form beside the list (AChecks), on a desktop: what is known of it, the way to read what the hotel sent
 * back or to the hotel's own page, and its actions. It is the page's ivory card while the form waits for the reader:
 * to be read, or for more time once its link has ended.
 *
 *   <RequestSidePanel key={chosen.id} request={chosen} canUpdate={canUpdate} />
 */
export function RequestSidePanel({ request, canUpdate }: RequestSidePanelProps) {
  const detail = useHotelInfoRequest(request.id);
  const isIvory = canUpdate && (isToRead(request) || hasEndedWithHotel(request));
  return (
    <Panel
      title={infoRequestHotelName(request)}
      tone={isIvory ? "ivory" : "paper"}
      testID="request-side"
    >
      <RequestCard
        request={detail.data ?? request}
        canUpdate={canUpdate}
        isActionLead={isIvory && !isToRead(request)}
        lead={<WaysOn request={request} isIvory={isIvory} />}
      />
    </Panel>
  );
}
