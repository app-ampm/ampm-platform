import { useClientWeddings } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

export interface AskRsvpTeamProps {
  readonly projectId: string;
  /** Across a phone; as wide as its words beside a desk's title. */
  readonly fullWidth?: boolean | undefined;
}

/**
 * The way to have the guest list changed, or to ask about it: a request to AMPM, about the guests (CP-36). Not on the
 * sample wedding a demo looks around, nor once the wedding is over.
 *
 *   <AskRsvpTeam projectId={wedding.id} fullWidth />
 */
export function AskRsvpTeam({ projectId, fullWidth }: AskRsvpTeamProps) {
  const link = usePageLink();
  const isTheirs = useIsChatClient();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const kind = "question";
  if (!isTheirs || !kindsFor(wedding?.status).includes(kind)) return null;
  return (
    <Button
      icon="message"
      fullWidth={fullWidth}
      {...link(askHref({ weddingId: projectId, topic: "guests", kind }))}
      testID="guests-ask"
    >
      Ask the RSVP team
    </Button>
  );
}
