import { useTeamRequestCounts } from "@ampm/api-client";
import { Icon, ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { doorSentence, TEAM_REQUESTS } from "./queue.format";
import { useTeamRequestPermissions } from "./use-team-request-permissions";

/**
 * The way from the weddings to what their families ask, on a phone, which has no menu of an area's pages. It
 * says how many wait for the reader, as the gold count on the tab does.
 *
 *   {isPhone ? <RequestsDoor /> : null}
 */
export function RequestsDoor() {
  const link = usePageLink();
  const { canOpen } = useTeamRequestPermissions();
  const counts = useTeamRequestCounts(undefined, { enabled: canOpen }).data;
  if (!canOpen) return null;
  return (
    <ListItem
      tone="night"
      title="Requests"
      subtitle={counts ? doorSentence(counts) : "What the families ask us"}
      leading={<Icon name="inbox" />}
      showChevron
      {...link(TEAM_REQUESTS)}
      testID="weddings-requests"
    />
  );
}
