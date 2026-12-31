import { useClosingStatement, useClosingStatementLink } from "@ampm/api-client";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

/**
 * The family's closing statement once AMPM has settled the account (D-426): whether there is one, and the opening of it.
 *
 *   const { isReady, isOpening, open } = useStatement(wedding.id);
 */
export function useStatement(projectId: string) {
  const isReady = useClosingStatement(projectId).data?.isReady === true;
  const link = useClosingStatementLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return { isReady, isOpening: link.isPending, open };
}
