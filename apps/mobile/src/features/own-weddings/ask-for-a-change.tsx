import { useClientWeddings } from "@ampm/api-client";
import type { ClientFunction } from "@ampm/core";
import { Button } from "@ampm/ui";

import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { useIsChatClient } from "@/navigation/client-chat";
import { usePageLink } from "@/navigation/use-page-link";

export interface AskForAChangeProps {
  readonly projectId: string;
  readonly fn: Pick<ClientFunction, "id" | "status">;
  readonly className?: string | undefined;
}

/**
 * The way to have something of a function changed: a request about it (CP-36, D-320). Not for one that is off, nor on the
 * sample wedding a demo looks around, nor once the wedding is over.
 *
 *   <AskForAChange projectId={wedding.id} fn={fn} className="self-stretch" />
 */
export function AskForAChange({ projectId, fn, className }: AskForAChangeProps) {
  const link = usePageLink();
  const isTheirs = useIsChatClient();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const kind = "change_request";
  if (fn.status === "cancelled" || !isTheirs || !kindsFor(wedding?.status).includes(kind))
    return null;
  return (
    <Button
      variant="paper"
      icon="message"
      {...link(askHref({ weddingId: projectId, functionId: fn.id, kind }))}
      className={className}
      testID="function-ask"
    >
      Ask for a change
    </Button>
  );
}
