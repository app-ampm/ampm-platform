import { useClientWeddings } from "@ampm/api-client";
import { Button, Text, type ButtonProps } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

const KIND = "question";

interface AskProps {
  readonly projectId: string;
}

/** Whether the list can be asked about: not on the sample wedding a demo looks around, nor once the wedding is over. */
function useCanAskRsvp(projectId: string): boolean {
  const isTheirs = useIsChatClient();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  return isTheirs && kindsFor(wedding?.status).includes(KIND);
}

export interface AskRsvpTeamProps extends AskProps {
  /** `secondary` where it is not the page's one thing to press: on a household's sheet. */
  readonly variant?: ButtonProps["variant"];
  readonly testID?: string | undefined;
}

/**
 * The way to have the guest list changed, or to ask about it: a request to AMPM, about the guests (CP-36). Nothing where
 * there is nobody to ask.
 *
 *   <AskRsvpTeam projectId={wedding.id} variant="secondary" />
 */
export function AskRsvpTeam({ projectId, variant, testID = "guests-ask" }: AskRsvpTeamProps) {
  const link = usePageLink();
  if (!useCanAskRsvp(projectId)) return null;
  return (
    <Button
      variant={variant}
      size={variant === "secondary" ? "md" : "lg"}
      fullWidth
      {...link(askHref({ weddingId: projectId, topic: "guests", kind: KIND }))}
      testID={testID}
    >
      Ask the RSVP team
    </Button>
  );
}

/**
 * Beside the households: who changes the list, and the way to tell them (AGuestList); who changes it alone, where they
 * can't be asked.
 *
 *   <SomethingToChange projectId={wedding.id} />
 */
export function SomethingToChange({ projectId }: AskProps) {
  if (!useCanAskRsvp(projectId))
    return <Text className="text-sm">Only our RSVP team can change the list.</Text>;
  return (
    <Panel tone="ivory" title="Something to change?">
      <Text className="text-md">
        Only our RSVP team can change the list. Tell them, and they’ll do it.
      </Text>
      <AskRsvpTeam projectId={projectId} />
    </Panel>
  );
}
