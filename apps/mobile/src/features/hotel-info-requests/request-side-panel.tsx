import { useRouter } from "expo-router";

import { useHotelInfoRequest } from "@ampm/api-client";
import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { infoRequestHotelName } from "./info-requests.format";
import { RequestCard } from "./request-card";
import { hasSubmission } from "./review-moves";

export interface RequestSidePanelProps {
  /** The list's own row, which stands in while the form's full model loads. */
  readonly request: HotelInfoRequestSummaryView;
  readonly canUpdate: boolean;
}

/**
 * The chosen form beside the list (Admin-Forms), on a desktop: what is known of it and its actions, then
 * the way to read what the hotel sent back, or to the hotel's own page.
 *
 *   <RequestSidePanel key={chosen.id} request={chosen} canUpdate={canUpdate} />
 */
export function RequestSidePanel({ request, canUpdate }: RequestSidePanelProps) {
  const router = useRouter();
  const detail = useHotelInfoRequest(request.id);
  const { id: requestId, hotelId } = request;
  return (
    <Panel title={infoRequestHotelName(request)} testID="request-side">
      <RequestCard request={detail.data ?? request} canUpdate={canUpdate} />
      <Row gap={2} wrap>
        {hasSubmission(request.status) ? (
          <Button
            variant="ink"
            onPress={() =>
              router.push({ pathname: "/hotels-admin/requests/[requestId]", params: { requestId } })
            }
            testID="request-side-read"
          >
            Read it
          </Button>
        ) : null}
        {hotelId ? (
          <Button
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } })
            }
            testID="request-side-hotel"
          >
            Open the hotel
          </Button>
        ) : null}
      </Row>
    </Panel>
  );
}
