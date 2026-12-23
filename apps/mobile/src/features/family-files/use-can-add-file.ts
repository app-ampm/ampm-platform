import { useClientWeddings } from "@ampm/api-client";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { useIsChatClient } from "@/navigation/client-chat";

/**
 * Whether the family may send a file for this wedding just now: never for the sample one a demo looks around, and not
 * while the wedding is on hold or once it is over. The server decides.
 *
 *   const canAdd = useCanAddFile(wedding.id);
 */
export function useCanAddFile(projectId: string): boolean {
  const isTheirs = useIsChatClient();
  const stop = useWeddingStops()(projectId);
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  return isTheirs && stop === null && wedding !== undefined && wedding.status !== "closed";
}
