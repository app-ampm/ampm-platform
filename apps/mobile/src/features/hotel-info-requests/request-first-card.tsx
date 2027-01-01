import type { HotelInfoRequestSummaryView } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { infoRequestHotelName } from "./info-requests.format";
import { requestToReadText } from "./requests-list.format";

export interface RequestFirstCardProps {
  /** A form the hotel has sent back. */
  readonly request: HotelInfoRequestSummaryView;
}

/**
 * The form to read first, on the page's one ivory card (AmChecks), where no form stands beside the list: a phone and a
 * tablet. It opens the page its row opens.
 *
 *   <RequestFirstCard request={first} />
 */
export function RequestFirstCard({ request }: RequestFirstCardProps) {
  const link = usePageLink();
  return (
    <Panel title={infoRequestHotelName(request)} tone="ivory" testID="request-first">
      <Text>{requestToReadText(request)}</Text>
      <Button
        size="lg"
        fullWidth
        className="mt-1.5"
        {...link({
          pathname: "/hotels-admin/requests/[requestId]",
          params: { requestId: request.id },
        })}
        testID="request-first-read"
      >
        Read it
      </Button>
    </Panel>
  );
}
